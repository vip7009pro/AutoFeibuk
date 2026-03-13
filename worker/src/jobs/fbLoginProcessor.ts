import type { Job } from "bullmq";
import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { prisma } from "../db/prisma.js";
import { encryptCookieData } from "../crypto/cookieCrypto.js";
import type { FbLoginJobData } from "../queues/fbLoginQueue.js";
import { logger } from "../infra/logger.js";

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function fbLoginProcessor(job: Job<FbLoginJobData>) {
  const userId = job.data.userId;

  logger.info({ jobId: job.id, userId, name: job.name }, "fb_login_job_started");

  const baseDir = process.env.FB_USER_DATA_DIR ?? path.resolve(process.cwd(), ".pw-user-data");
  const userDataDir = path.resolve(baseDir, userId);
  fs.mkdirSync(userDataDir, { recursive: true });

  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    slowMo: Number(process.env.FB_SLOWMO_MS ?? "0") || 0,
    userAgent:
      process.env.FB_USER_AGENT ??
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    viewport: { width: 1280, height: 720 }
  });

  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto("https://www.facebook.com", { waitUntil: "domcontentloaded", timeout: 60_000 });

  if (job.name === "switchIdentity") {
    const facebookPageId = job.data.facebookPageId;
    if (!facebookPageId) {
      await context.close();
      throw new Error("facebook_page_id_missing");
    }

    // Navigate to the managed page and open the create-post dialog so the user can manually switch identity.
    const base = "https://www.facebook.com";
    const isNumeric = /^\d+$/.test(facebookPageId);
    const target = isNumeric ? `${base}/profile.php?id=${facebookPageId}` : `${base}/${facebookPageId}`;
    await page.goto(target, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await sleep(1200);

    const createPost = page
      .locator('a[role="button"], div[role="button"]')
      .filter({ hasText: /Create post|Write something|Tạo bài viết|Bạn đang nghĩ gì/i })
      .first();
    if ((await createPost.count()) > 0) {
      await createPost.click({ timeout: 30_000 });
    }

    logger.info({ jobId: job.id, userId, facebookPageId }, "fb_switch_identity_ready");

    const timeoutMs = Number(process.env.FB_SWITCH_IDENTITY_TIMEOUT_MS ?? "600000");
    await sleep(timeoutMs);

    // Best-effort persist cookies so automation jobs can reuse the authenticated session.
    // switchIdentity is often used after login, but the DB cookieData may still be stale.
    try {
      const cookies = await context.cookies();
      const hasLoginCookie = cookies.some((c) => c.name === "c_user");
      if (hasLoginCookie) {
        const enc = encryptCookieData(JSON.stringify(cookies));
        const existing = await prisma.facebookAccount.findFirst({
          where: { userId },
          orderBy: { createdAt: "desc" }
        });
        if (existing) {
          await prisma.facebookAccount.update({ where: { id: existing.id }, data: { cookieData: enc } });
        } else {
          await prisma.facebookAccount.create({ data: { userId, cookieData: enc } });
        }
        logger.info({ jobId: job.id, userId, accountId: existing?.id ?? null }, "fb_switch_identity_saved_cookies");
      } else {
        logger.warn({ jobId: job.id, userId }, "fb_switch_identity_no_login_cookie_to_save");
      }
    } catch (e) {
      logger.warn({ jobId: job.id, userId, err: e }, "fb_switch_identity_cookie_save_failed");
    }

    await context.close();
    return { ok: true };
  }

  const timeoutMs = Number(process.env.FB_LOGIN_TIMEOUT_MS ?? "600000");
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    const cookies = await context.cookies();
    const hasLoginCookie = cookies.some((c) => c.name === "c_user");
    if (hasLoginCookie) {
      const enc = encryptCookieData(JSON.stringify(cookies));

      const existing = await prisma.facebookAccount.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" }
      });

      if (existing) {
        await prisma.facebookAccount.update({ where: { id: existing.id }, data: { cookieData: enc } });
      } else {
        await prisma.facebookAccount.create({ data: { userId, cookieData: enc } });
      }

      logger.info({ jobId: job.id, userId, accountId: existing?.id ?? null }, "fb_login_saved_cookies");

      await context.close();
      return { ok: true };
    }

    await sleep(2000);
  }

  await context.close();
  logger.error({ jobId: job.id, userId }, "fb_login_timeout");
  throw new Error("facebook_login_timeout");
}

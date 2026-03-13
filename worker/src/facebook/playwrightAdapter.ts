import crypto from "crypto";
import type { FacebookAdapter, FacebookAdapterContext, FbDetectedPost, FbManagedPage } from "./types.js";
import { loadCookieData } from "./cookieStore.js";
import { createContextFromCookies, rand, sleep } from "./pwSession.js";
import os from "os";
import path from "path";
import fs from "fs";

function stableId(input: string) {
  return crypto.createHash("sha256").update(input).digest("hex").slice(0, 18);
}

function normalizeToMobile(url: string) {
  try {
    const u = new URL(url);
    if (u.hostname === "www.facebook.com") u.hostname = "m.facebook.com";
    return u.toString();
  } catch {
    return url;
  }
}

async function openCreatePostDialog(page: import("playwright").Page) {
  const dialog = page.locator('[role="dialog"]').first();
  if ((await dialog.count()) > 0) return dialog;

  const triggers = [
    page
      .locator('a[role="button"], div[role="button"], span')
      .filter({ hasText: /Create post|Write something|Tạo bài viết|Bạn đang nghĩ gì|What's on your mind/i })
      .first(),
    page.locator('[role="textbox"]').first(),
    page.locator('textarea').first()
  ];

  for (const t of triggers) {
    try {
      if ((await t.count()) === 0) continue;
      await t.scrollIntoViewIfNeeded();
      await t.click({ timeout: 5000 });
      await page.waitForTimeout(800);
      if ((await dialog.count()) > 0) return dialog;
    } catch {
      // try next trigger
    }
  }

  throw new Error("facebook_create_post_dialog_not_found");
}

export function createPlaywrightFacebookAdapter(ctx: FacebookAdapterContext): FacebookAdapter {
  return {
    async fetchManagedPages(): Promise<FbManagedPage[]> {
      return [];
    },

    async scanSourcePage(sourcePageUrl: string): Promise<FbDetectedPost[]> {
      const cookieData = await loadCookieData(ctx.userId);
      if (!cookieData) throw new Error("facebook_cookies_missing");

      const session = await createContextFromCookies(cookieData);
      try {
        const page = await session.context.newPage();
        const target = normalizeToMobile(sourcePageUrl);

        await page.goto(target, { waitUntil: "domcontentloaded", timeout: 60_000 });
        await sleep(rand(800, 1600));

        const isLoggedIn = await page.locator("text=Log in").first().count();
        if (isLoggedIn > 0) throw new Error("facebook_not_logged_in");

        await page.waitForTimeout(rand(800, 1600));

        const messageLocators = page.locator('div[data-ad-preview="message"]').locator(":scope");
        const count = Math.min(await messageLocators.count(), 5);

        const results: FbDetectedPost[] = [];
        for (let i = 0; i < count; i++) {
          const el = messageLocators.nth(i);
          const content = (await el.innerText()).trim();
          if (!content) continue;

          const images = await el.evaluate((node) => {
            const container = (node as HTMLElement).closest('div[data-ft]') ?? node.parentElement;
            const imgs = Array.from(container?.querySelectorAll('img') ?? []);
            const srcs = imgs
              .map((img) => (img as HTMLImageElement).currentSrc || (img as HTMLImageElement).src)
              .filter((s) => typeof s === "string" && s.length > 0);
            const filtered = srcs.filter((s) => {
              const u = s.toLowerCase();
              if (u.includes("/images/emoji")) return false;
              if (u.includes("emoji.php")) return false;
              if (u.includes("static.xx.fbcdn.net")) return false;
              return true;
            });
            const uniq = Array.from(new Set(filtered));
            return uniq.slice(0, 10);
          });

          results.push({
            facebookPostId: `pw_${stableId(target + "|" + content)}_${i}`,
            content,
            images
          });
        }

        return results;
      } finally {
        await session.close();
      }
    },

    async repostToManagedPage(facebookPageId: string, content: string, opts?: { pageName?: string; imageUrls?: string[] }) {
      const cookieData = await loadCookieData(ctx.userId);
      if (!cookieData) throw new Error("facebook_cookies_missing");

      const session = await createContextFromCookies(cookieData);
      try {
        const page = await session.context.newPage();

        const base = "https://m.facebook.com";
        const isNumeric = /^\d+$/.test(facebookPageId);
        const target = isNumeric ? `${base}/profile.php?id=${facebookPageId}` : `${base}/${facebookPageId}`;

        await page.goto(target, { waitUntil: "domcontentloaded", timeout: 60_000 });
        await sleep(rand(900, 1800));

        const isLoggedIn = await page.locator("text=Log in").first().count();
        if (isLoggedIn > 0) throw new Error("facebook_not_logged_in");

        // Open the post composer (robust across FB UI variants)
        let dialog;
        try {
          dialog = await openCreatePostDialog(page);
        } catch (e) {
          const tmpDir = path.join(os.tmpdir(), "autofeibuk");
          fs.mkdirSync(tmpDir, { recursive: true });
          const p = path.join(tmpDir, `fb_repost_no_dialog_${stableId(target)}_${Date.now()}.png`);
          await page.screenshot({ path: p, fullPage: true });
          throw e;
        }

        const composer = dialog.locator('[role="textbox"]').first();
        await composer.waitFor({ timeout: 30_000 });
        await composer.click();
        await page.keyboard.type(content, { delay: rand(5, 20) });
        await sleep(rand(400, 900));

        // Try to switch identity to managed page if selector exists
        if (opts?.pageName) {
          const postingAs = dialog.locator('div[role="button"]').filter({ hasText: /Posting as|Đăng với tư cách/i }).first();
          if ((await postingAs.count()) > 0) {
            await postingAs.click();
            const choose = page.locator('div[role="menuitem"], div[role="button"]').filter({ hasText: new RegExp(opts.pageName, "i") }).first();
            if ((await choose.count()) > 0) await choose.click();
          }
        }

        // Attach images if provided (best-effort)
        const imageUrls = (opts?.imageUrls ?? []).filter((u) => typeof u === "string" && u.length > 0).slice(0, 4);
        if (imageUrls.length > 0) {
          const tmpDir = path.join(os.tmpdir(), "autofeibuk");
          fs.mkdirSync(tmpDir, { recursive: true });

          const files: string[] = [];
          for (let i = 0; i < imageUrls.length; i++) {
            try {
              const url = imageUrls[i];
              const resp = await page.request.get(url);
              if (!resp.ok()) continue;
              const buf = await resp.body();
              const filePath = path.join(tmpDir, `fb_${stableId(url)}_${i}.jpg`);
              fs.writeFileSync(filePath, buf);
              files.push(filePath);
            } catch {
              // ignore single image failure
            }
          }

          if (files.length > 0) {
            const fileInput = dialog.locator('input[type="file"]').first();
            if ((await fileInput.count()) > 0) {
              await fileInput.setInputFiles(files);
              await sleep(rand(1200, 2000));
            }
          }
        }

        const postButton = dialog
          .locator('div[role="button"], button')
          .filter({ hasText: /Post|Đăng/i })
          .first();
        await postButton.click({ timeout: 30_000 });
        await sleep(rand(1500, 2500));

        return { facebookRepostId: `pw_repost_${stableId(facebookPageId + "|" + Date.now().toString())}` };
      } finally {
        await session.close();
      }
    }
  };
}

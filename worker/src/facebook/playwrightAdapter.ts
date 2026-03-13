import crypto from "crypto";
import { URL } from "url";
import process from "process";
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

function normalizeForScan(url: string) {
  const useMobile = (process.env.FB_SCAN_MOBILE ?? "false") === "true";
  return useMobile ? normalizeToMobile(url) : url;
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
        const target = normalizeForScan(sourcePageUrl);

        await page.goto(target, { waitUntil: "domcontentloaded", timeout: 60_000 });
        await sleep(rand(800, 1600));

        const isLoggedIn = await page.locator("text=Log in").first().count();
        if (isLoggedIn > 0) throw new Error("facebook_not_logged_in");

        // Feed is often lazy-loaded; scroll a bit to ensure posts render.
        await page.waitForTimeout(rand(900, 1600));
        for (let i = 0; i < 3; i++) {
          await page.mouse.wheel(0, rand(700, 1200));
          await page.waitForTimeout(rand(700, 1100));
        }

        const messageCandidates = [
          // Common on desktop
          page.locator('div[data-ad-preview="message"]'),
          page.locator('div[data-ad-rendering-role="story_message"]'),
          // Common fallback: any auto-direction text inside a feed unit/article
          page.locator('[role="article"]').locator('div[dir="auto"]'),
          page.locator('div[data-pagelet^="FeedUnit_"]').locator('div[dir="auto"]')
        ];

        let messageLocators = messageCandidates[0].locator(":scope");
        for (const cand of messageCandidates) {
          const c = await cand.count();
          if (c > 0) {
            messageLocators = cand.locator(":scope");
            break;
          }
        }

        const rawCount = await messageLocators.count();
        const count = Math.min(rawCount, 5);

        const results: FbDetectedPost[] = [];
        for (let i = 0; i < count; i++) {
          const el = messageLocators.nth(i);
          const containerRoleArticle = el.locator('xpath=ancestor-or-self::*[@role="article"][1]').first();
          const containerFeedUnit = el.locator('xpath=ancestor::*[starts-with(@data-pagelet, "FeedUnit_")][1]').first();
          const container = (await containerFeedUnit.count()) > 0 ? containerFeedUnit : containerRoleArticle;

          try {
            await el.scrollIntoViewIfNeeded();
            await page.waitForTimeout(250);
          } catch {
            // ignore
          }

          try {
            const scopes = [(await container.count()) > 0 ? container : null, el].filter(Boolean) as any[];
            for (const scope of scopes) {
              // Click expanders repeatedly because FB can have nested "See more".
              for (let k = 0; k < 4; k++) {
                const expanders = scope.locator(
                  [
                    'a[aria-label*="See more" i]',
                    'a[aria-label*="Xem thêm" i]',
                    'div[role="button"][aria-label*="See more" i]',
                    'div[role="button"][aria-label*="Xem thêm" i]',
                    'a, div[role="button"], span'
                  ].join(',')
                ).filter({ hasText: /See more|Xem thêm/i });
                const n = await expanders.count();
                if (n === 0) break;
                // Click all visible expanders (best-effort)
                let clicked = 0;
                for (let j = 0; j < Math.min(n, 3); j++) {
                  try {
                    await expanders.nth(j).click({ timeout: 1500 });
                    clicked++;
                    await page.waitForTimeout(250);
                  } catch {
                    // ignore
                  }
                }
                if (clicked === 0) break;
              }
            }
          } catch {
            // best-effort
          }

          let content = (await el.innerText()).trim();
          // Clean up any leftover expand tokens that sometimes get included in innerText on desktop.
          content = content.replace(/\s*(See more|Xem thêm)\s*\.{0,3}\s*$/i, "").trim();
          if (!content) continue;

          const images = await (async () => {
            const nodeForImages = (await container.count()) > 0 ? container : el;
            return nodeForImages.evaluate((node) => {
              const root = node as any;
              const imgs = Array.from(root?.querySelectorAll?.('img') ?? []);
              const bgEls = Array.from(root?.querySelectorAll?.('[style*="background-image"]') ?? []);
              const urls: string[] = [];

              for (const img of imgs) {
                try {
                  const nw = (img as any).naturalWidth ?? 0;
                  const nh = (img as any).naturalHeight ?? 0;
                  // natural sizes are more reliable than layout rect on lazy-loaded desktop feeds
                  if (nw > 0 && nh > 0 && (nw < 200 || nh < 200)) continue;

                  const src = (img as any).currentSrc || (img as any).src;
                  if (typeof src !== "string" || src.length === 0) continue;
                  const u = src.toLowerCase();
                  if (u.startsWith("data:")) continue;
                  if (u.includes("/images/emoji")) continue;
                  if (u.includes("emoji.php")) continue;
                  if (u.includes("static.xx.fbcdn.net")) continue;
                  if (u.includes("p50x50")) continue;
                  if (u.includes("p40x40")) continue;
                  if (u.includes("p32x32")) continue;
                  if (!(u.includes("fbcdn.net") || u.includes("fna.fbcdn.net") || u.includes("scontent"))) continue;
                  urls.push(src);
                } catch {
                  // ignore
                }
              }

              for (const el of bgEls) {
                try {
                  const style = (el as any).style?.backgroundImage;
                  if (typeof style !== "string" || style.length === 0) continue;
                  const m = style.match(/url\(["']?(.*?)["']?\)/i);
                  if (!m?.[1]) continue;
                  const src = m[1];
                  if (typeof src !== "string" || src.length === 0) continue;
                  const u = src.toLowerCase();
                  if (u.startsWith("data:")) continue;
                  if (u.includes("/images/emoji")) continue;
                  if (u.includes("emoji.php")) continue;
                  if (u.includes("static.xx.fbcdn.net")) continue;
                  if (u.includes("p50x50")) continue;
                  if (u.includes("p40x40")) continue;
                  if (u.includes("p32x32")) continue;
                  if (!(u.includes("fbcdn.net") || u.includes("fna.fbcdn.net") || u.includes("scontent"))) continue;
                  urls.push(src);
                } catch {
                  // ignore
                }
              }

              const uniq = Array.from(new Set(urls));
              return uniq.slice(0, 10);
            });
          })();

          results.push({
            facebookPostId: `pw_${stableId(target + "|" + content)}_${i}`,
            content,
            images
          });
        }

        if (results.length === 0) {
          const tmpDir = path.join(os.tmpdir(), "autofeibuk");
          fs.mkdirSync(tmpDir, { recursive: true });
          const p = path.join(tmpDir, `fb_scan_no_posts_${stableId(target)}_${Date.now()}.png`);
          await page.screenshot({ path: p, fullPage: true });
          throw new Error(`facebook_scan_no_posts_detected:${p}`);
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

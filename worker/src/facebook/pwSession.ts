import { chromium, type Browser, type BrowserContext } from "playwright";

export async function createContextFromCookies(cookieData: string | null) {
  const headless = (process.env.FB_HEADLESS ?? "true") !== "false";
  const slowMo = Number(process.env.FB_SLOWMO_MS ?? "0") || 0;

  const browser: Browser = await chromium.launch({ headless, slowMo });

  const context: BrowserContext = await browser.newContext({
    userAgent:
      process.env.FB_USER_AGENT ??
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    viewport: { width: 1280, height: 720 }
  });

  if (cookieData) {
    const cookies = JSON.parse(cookieData) as Array<{
      name: string;
      value: string;
      domain: string;
      path: string;
      expires?: number;
      httpOnly?: boolean;
      secure?: boolean;
      sameSite?: "Lax" | "None" | "Strict";
    }>;

    await context.addCookies(
      cookies.map((c) => ({
        name: c.name,
        value: c.value,
        domain: c.domain,
        path: c.path,
        expires: c.expires,
        httpOnly: c.httpOnly,
        secure: c.secure,
        sameSite: c.sameSite
      }))
    );
  }

  return {
    browser,
    context,
    async close() {
      await context.close();
      await browser.close();
    }
  };
}

export async function sleep(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}

export function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

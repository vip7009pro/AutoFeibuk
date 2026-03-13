import { Router } from "express";
import { z } from "zod";
import { URL } from "url";
import process from "process";
import { Buffer } from "buffer";
import { requireAuth } from "../middleware/auth.js";
import { prisma } from "../db/prisma.js";
import { decryptCookieData } from "../crypto/cookieCrypto.js";

export const mediaRouter = Router();

mediaRouter.use(requireAuth);

const fbImageSchema = z.object({ url: z.string().min(1) });

mediaRouter.get("/fb-image", async (req, res) => {
  const parsed = fbImageSchema.safeParse({ url: req.query.url });
  if (!parsed.success) {
    return res.status(400).json({ error: "invalid_input", details: parsed.error.flatten() });
  }

  let u: URL;
  try {
    u = new URL(parsed.data.url);
  } catch {
    return res.status(400).json({ error: "invalid_url" });
  }

  if (u.protocol !== "http:" && u.protocol !== "https:") {
    return res.status(400).json({ error: "invalid_url" });
  }

  const host = u.hostname.toLowerCase();
  const isFbCdn = host.includes("fbcdn.net") || host.includes("fna.fbcdn.net") || host.includes("scontent");
  if (!isFbCdn) {
    return res.status(400).json({ error: "url_not_allowed" });
  }

  const acc = await prisma.facebookAccount.findFirst({
    where: { userId: req.user!.id },
    orderBy: { createdAt: "desc" }
  });

  if (!acc?.cookieData) return res.status(400).json({ error: "facebook_cookies_missing" });

  let cookieHeader = "";
  try {
    const cookieJson = decryptCookieData(acc.cookieData);
    const cookies = JSON.parse(cookieJson) as Array<{ name: string; value: string }>; 
    cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
  } catch {
    return res.status(500).json({ error: "facebook_cookie_decode_failed" });
  }

  const resp = await globalThis.fetch(u.toString(), {
    headers: {
      cookie: cookieHeader,
      "user-agent":
        process.env.FB_USER_AGENT ??
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
    }
  });

  if (!resp.ok) {
    return res.status(resp.status).json({ error: "fetch_failed", status: resp.status });
  }

  const contentType = resp.headers.get("content-type") ?? "application/octet-stream";
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", "private, max-age=3600");

  const ab = await resp.arrayBuffer();
  res.status(200).send(Buffer.from(ab));
});

import crypto from "crypto";
import process from "process";
import { Buffer } from "buffer";

function getKey() {
  const raw = process.env.COOKIE_ENCRYPTION_KEY;
  if (!raw) throw new Error("cookie_encryption_key_missing");

  let key: Buffer;
  if (/^[A-Fa-f0-9]{64}$/.test(raw)) {
    key = Buffer.from(raw, "hex");
  } else {
    key = Buffer.from(raw, "base64");
  }

  if (key.length !== 32) {
    key = crypto.createHash("sha256").update(raw, "utf8").digest();
  }
  return key;
}

export function decryptCookieData(enc: string) {
  if (!enc.startsWith("v1:")) return enc;
  const key = getKey();
  const parts = enc.split(":");
  if (parts.length !== 4) throw new Error("cookie_ciphertext_invalid_format");

  const iv = Buffer.from(parts[1], "base64");
  const tag = Buffer.from(parts[2], "base64");
  const ciphertext = Buffer.from(parts[3], "base64");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);

  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plain.toString("utf8");
}

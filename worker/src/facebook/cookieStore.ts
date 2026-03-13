import { prisma } from "../db/prisma.js";
import { decryptCookieData } from "../crypto/cookieCrypto.js";

export async function loadCookieData(userId: string) {
  const acc = await prisma.facebookAccount.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" }
  });
  if (!acc?.cookieData) return null;
  return decryptCookieData(acc.cookieData);
}

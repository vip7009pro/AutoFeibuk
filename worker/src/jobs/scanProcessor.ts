import type { Job } from "bullmq";
import { prisma } from "../db/prisma.js";
import { createFacebookAdapter } from "../facebook/index.js";
import { rewriteQueue } from "../queues/rewriteQueue.js";
import type { ScanJobData } from "../queues/scanQueue.js";

export async function scanProcessor(job: Job<ScanJobData>) {
  const managedPageId = job.data.managedPageId;

  const managedPage = await prisma.managedPage.findUnique({ where: { id: managedPageId } });
  if (!managedPage) return;

  const automation = await prisma.automationJob.findUnique({ where: { managedPageId } });
  if (!automation || automation.status !== "running") return;

  const sources = await prisma.sourcePage.findMany({
    where: { managedPageId, active: true },
    orderBy: { sourcePageName: "asc" }
  });

  const fb = createFacebookAdapter({ userId: managedPage.userId });

  for (const source of sources) {
    const detected = await fb.scanSourcePage(source.sourcePageUrl);

    for (const p of detected) {
      const exists = await prisma.post.findUnique({
        where: { sourcePageId_facebookPostId: { sourcePageId: source.id, facebookPostId: p.facebookPostId } }
      });
      if (exists) continue;

      const created = await prisma.post.create({
        data: {
          sourcePageId: source.id,
          facebookPostId: p.facebookPostId,
          originalContent: p.content
          ,
          imageUrls: p.images ?? []
        }
      });

      await rewriteQueue.add(
        "rewritePost",
        { postId: created.id },
        {
          attempts: 3,
          backoff: { type: "exponential", delay: 10_000 },
          removeOnComplete: 1000,
          removeOnFail: 1000
        }
      );
    }

    await prisma.sourcePage.update({ where: { id: source.id }, data: { lastScanTime: new Date() } });
  }

  await prisma.automationJob.update({ where: { managedPageId }, data: { lastRun: new Date() } });
}

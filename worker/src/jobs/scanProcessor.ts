import type { Job } from "bullmq";
import { prisma } from "../db/prisma.js";
import { createFacebookAdapter } from "../facebook/index.js";
import { rewriteQueue } from "../queues/rewriteQueue.js";
import type { ScanJobData } from "../queues/scanQueue.js";

export async function scanProcessor(job: Job<ScanJobData>) {
  const managedPageId = job.data.managedPageId;
  const force = job.data.force === true;

  const managedPage = await prisma.managedPage.findUnique({ where: { id: managedPageId } });
  if (!managedPage) return;

  const automation = await prisma.automationJob.findUnique({ where: { managedPageId } });
  if (!force && (!automation || automation.status !== "running")) return;

  const sources = await prisma.sourcePage.findMany({
    where: { managedPageId, active: true },
    orderBy: { sourcePageName: "asc" }
  });

  const fb = createFacebookAdapter({ userId: managedPage.userId });

  await job.updateProgress({
    phase: "starting",
    sourcesTotal: sources.length,
    sourcesDone: 0,
    postsDetected: 0,
    postsCreated: 0,
    postsSkippedExisting: 0,
    previews: [] as Array<{ sourcePageId: string; facebookPostId: string; contentPreview: string }>
  });

  let sourcesDone = 0;
  let postsDetected = 0;
  let postsCreated = 0;
  let postsSkippedExisting = 0;
  let previews: Array<{ sourcePageId: string; facebookPostId: string; contentPreview: string }> = [];

  for (const source of sources) {
    await job.updateProgress({
      phase: "scanning",
      sourcesTotal: sources.length,
      sourcesDone,
      currentSourceId: source.id,
      currentSourceUrl: source.sourcePageUrl,
      postsDetected,
      postsCreated,
      postsSkippedExisting,
      previews
    });

    const detected = await fb.scanSourcePage(source.sourcePageUrl);

    postsDetected += detected.length;
    for (const p of detected.slice(0, 3)) {
      if (previews.length >= 10) break;
      const contentPreview = (p.content ?? "").replace(/\s+/g, " ").trim().slice(0, 180);
      previews.push({ sourcePageId: source.id, facebookPostId: p.facebookPostId, contentPreview });
    }

    await job.updateProgress({
      phase: "scanning",
      sourcesTotal: sources.length,
      sourcesDone,
      currentSourceId: source.id,
      currentSourceUrl: source.sourcePageUrl,
      postsDetected,
      postsCreated,
      postsSkippedExisting,
      previews
    });

    for (const p of detected) {
      const exists = await prisma.post.findUnique({
        where: { sourcePageId_facebookPostId: { sourcePageId: source.id, facebookPostId: p.facebookPostId } }
      });
      if (exists) {
        postsSkippedExisting++;
        continue;
      }

      const created = await prisma.post.create({
        data: {
          sourcePageId: source.id,
          facebookPostId: p.facebookPostId,
          originalContent: p.content
          ,
          imageUrls: p.images ?? []
        }
      });

      postsCreated++;
      await job.updateProgress({
        phase: "scanning",
        sourcesTotal: sources.length,
        sourcesDone,
        currentSourceId: source.id,
        currentSourceUrl: source.sourcePageUrl,
        postsDetected,
        postsCreated,
        postsSkippedExisting,
        previews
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
    sourcesDone++;
    await job.updateProgress({
      phase: "scanning",
      sourcesTotal: sources.length,
      sourcesDone,
      postsDetected,
      postsCreated,
      postsSkippedExisting,
      previews
    });
  }

  if (automation) {
    await prisma.automationJob.update({ where: { managedPageId }, data: { lastRun: new Date() } });
  }

  await job.updateProgress({
    phase: "done",
    sourcesTotal: sources.length,
    sourcesDone,
    postsDetected,
    postsCreated,
    postsSkippedExisting,
    previews
  });
}

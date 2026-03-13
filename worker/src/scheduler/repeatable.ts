import { scanQueue } from "../queues/scanQueue.js";
import { prisma } from "../db/prisma.js";

export async function syncRepeatableScanJobs() {
  const running = await prisma.automationJob.findMany({
    where: { status: "running" },
    select: { managedPageId: true, scanIntervalSeconds: true }
  });

  const runningIds = new Set(running.map((r: { managedPageId: string }) => r.managedPageId));

  const repeatables = await scanQueue.getRepeatableJobs();
  for (const r of repeatables) {
    const key = r.key;
    const jobId = r.id;
    if (!jobId?.startsWith("scan:")) continue;
    const pageId = jobId.slice("scan:".length);

    if (!runningIds.has(pageId)) {
      await scanQueue.removeRepeatableByKey(key);
    }
  }

  for (const r of running) {
    await scanQueue.add(
      "scanSources",
      { managedPageId: r.managedPageId },
      {
        jobId: `scan:${r.managedPageId}`,
        repeat: { every: r.scanIntervalSeconds * 1000 },
        removeOnComplete: 1000,
        removeOnFail: 1000
      }
    );
  }
}

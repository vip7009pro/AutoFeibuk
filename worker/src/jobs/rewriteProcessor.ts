import type { Job } from "bullmq";
import { prisma } from "../db/prisma.js";
import { rewriteVietnamesePost } from "../llm/gemini.js";
import { repostQueue } from "../queues/repostQueue.js";
import type { RewriteJobData } from "../queues/rewriteQueue.js";

export async function rewriteProcessor(job: Job<RewriteJobData>) {
  const post = await prisma.post.findUnique({
    where: { id: job.data.postId },
    include: { sourcePage: { include: { managedPage: true } } }
  });

  if (!post) return;
  if (post.rewrittenContent) return;

  const rewritten = await rewriteVietnamesePost({
    original: post.originalContent,
    sourcePageName: post.sourcePage.sourcePageName
  });

  const updated = await prisma.post.update({
    where: { id: post.id },
    data: { rewrittenContent: rewritten }
  });

  await repostQueue.add(
    "repost",
    { managedPageId: post.sourcePage.managedPageId, postId: updated.id },
    {
      attempts: 3,
      backoff: { type: "exponential", delay: 10_000 },
      removeOnComplete: 1000,
      removeOnFail: 1000
    }
  );
}

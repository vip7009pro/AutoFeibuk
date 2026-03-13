import type { Job } from "bullmq";
import { prisma } from "../db/prisma.js";
import { createFacebookAdapter } from "../facebook/index.js";
import type { RepostJobData } from "../queues/repostQueue.js";

export async function repostProcessor(job: Job<RepostJobData>) {
  const managedPage = await prisma.managedPage.findUnique({ where: { id: job.data.managedPageId } });
  if (!managedPage) return;

  const post = await prisma.post.findUnique({
    where: { id: job.data.postId },
    include: { sourcePage: true }
  });
  if (!post) return;
  if (!post.rewrittenContent) throw new Error("missing_rewritten_content");

  const existing = await prisma.repost.findFirst({
    where: { managedPageId: managedPage.id, postId: post.id }
  });
  if (existing && existing.status === "posted") return;

  const repost = existing
    ? existing
    : await prisma.repost.create({
        data: {
          managedPageId: managedPage.id,
          postId: post.id,
          status: "pending"
        }
      });

  const fb = createFacebookAdapter({ userId: managedPage.userId });
  const result = await fb.repostToManagedPage(managedPage.facebookPageId, post.rewrittenContent, {
    pageName: managedPage.pageName,
    imageUrls: (post as any).imageUrls ?? []
  });

  await prisma.repost.update({
    where: { id: repost.id },
    data: { status: "posted", facebookRepostId: result.facebookRepostId }
  });
}

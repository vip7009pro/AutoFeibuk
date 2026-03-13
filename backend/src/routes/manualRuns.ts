import { Router } from "express";
import { z } from "zod";
import { Queue } from "bullmq";
import { requireAuth } from "../middleware/auth.js";
import { prisma } from "../db/prisma.js";
import { redisConnection } from "../queues/redisConnection.js";

export const manualRunsRouter = Router();

manualRunsRouter.use(requireAuth);

const scanSchema = z.object({ managedPageId: z.string().min(1) });
manualRunsRouter.post("/scan", async (req, res) => {
  const parsed = scanSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input", details: parsed.error.flatten() });

  const page = await prisma.managedPage.findFirst({ where: { id: parsed.data.managedPageId, userId: req.user!.id } });
  if (!page) return res.status(404).json({ error: "not_found" });

  const scanQueue = new Queue("scanQueue", { connection: redisConnection });
  try {
    const job = await scanQueue.add(
      "scanSources",
      { managedPageId: page.id, force: true },
      { removeOnComplete: 1000, removeOnFail: 1000 }
    );
    res.json({ ok: true, jobId: job.id, name: job.name });
  } finally {
    await scanQueue.close();
  }
});

const jobStatusSchema = z.object({
  queue: z.enum(["scanQueue", "rewriteQueue", "repostQueue", "fbLoginQueue"]),
  jobId: z.string().min(1)
});

manualRunsRouter.get("/job", async (req, res) => {
  const parsed = jobStatusSchema.safeParse({ queue: req.query.queue, jobId: req.query.jobId });
  if (!parsed.success) return res.status(400).json({ error: "invalid_input", details: parsed.error.flatten() });

  const q = new Queue(parsed.data.queue, { connection: redisConnection });
  try {
    const job = await q.getJob(parsed.data.jobId);
    if (!job) return res.status(404).json({ error: "not_found" });

    const state = await job.getState();
    res.json({
      ok: true,
      queue: parsed.data.queue,
      jobId: job.id,
      name: job.name,
      state,
      progress: job.progress,
      failedReason: job.failedReason ?? null,
      finishedOn: job.finishedOn ?? null,
      processedOn: job.processedOn ?? null,
      timestamp: job.timestamp ?? null
    });
  } finally {
    await q.close();
  }
});

const rewriteSchema = z.object({ postId: z.string().min(1) });
manualRunsRouter.post("/rewrite", async (req, res) => {
  const parsed = rewriteSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input", details: parsed.error.flatten() });

  const post = await prisma.post.findFirst({
    where: {
      id: parsed.data.postId,
      sourcePage: { managedPage: { userId: req.user!.id } }
    }
  });
  if (!post) return res.status(404).json({ error: "not_found" });

  const rewriteQueue = new Queue("rewriteQueue", { connection: redisConnection });
  try {
    const job = await rewriteQueue.add(
      "rewritePost",
      { postId: post.id },
      { attempts: 3, backoff: { type: "exponential", delay: 10_000 }, removeOnComplete: 1000, removeOnFail: 1000 }
    );
    res.json({ ok: true, jobId: job.id, name: job.name });
  } finally {
    await rewriteQueue.close();
  }
});

const repostSchema = z.object({ managedPageId: z.string().min(1), postId: z.string().min(1) });
manualRunsRouter.post("/repost", async (req, res) => {
  const parsed = repostSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input", details: parsed.error.flatten() });

  const page = await prisma.managedPage.findFirst({ where: { id: parsed.data.managedPageId, userId: req.user!.id } });
  if (!page) return res.status(404).json({ error: "not_found" });

  const post = await prisma.post.findFirst({
    where: {
      id: parsed.data.postId,
      sourcePage: { managedPageId: page.id, managedPage: { userId: req.user!.id } }
    }
  });
  if (!post) return res.status(404).json({ error: "not_found" });

  const repostQueue = new Queue("repostQueue", { connection: redisConnection });
  try {
    const job = await repostQueue.add(
      "repost",
      { managedPageId: page.id, postId: post.id },
      { attempts: 2, backoff: { type: "exponential", delay: 10_000 }, removeOnComplete: 1000, removeOnFail: 1000 }
    );
    res.json({ ok: true, jobId: job.id, name: job.name });
  } finally {
    await repostQueue.close();
  }
});

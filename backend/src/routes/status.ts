import { Router } from "express";
import { Queue } from "bullmq";
import { redisConnection } from "../queues/redisConnection.js";
import { prisma } from "../db/prisma.js";
import { requireAuth } from "../middleware/auth.js";

export const statusRouter = Router();

statusRouter.use(requireAuth);

statusRouter.get("/", async (_req, res) => {
  const queues = {
    scanQueue: new Queue("scanQueue", { connection: redisConnection }),
    rewriteQueue: new Queue("rewriteQueue", { connection: redisConnection }),
    repostQueue: new Queue("repostQueue", { connection: redisConnection }),
    fbLoginQueue: new Queue("fbLoginQueue", { connection: redisConnection })
  };

  try {
    const [scan, rewrite, repost, fbLogin] = await Promise.all([
      queues.scanQueue.getJobCounts("waiting", "active", "delayed", "completed", "failed", "paused"),
      queues.rewriteQueue.getJobCounts("waiting", "active", "delayed", "completed", "failed", "paused"),
      queues.repostQueue.getJobCounts("waiting", "active", "delayed", "completed", "failed", "paused"),
      queues.fbLoginQueue.getJobCounts("waiting", "active", "delayed", "completed", "failed", "paused")
    ]);

    await prisma.$queryRaw`SELECT 1`;

    res.json({
      ok: true,
      db: { ok: true },
      redis: { ok: true },
      queues: {
        scanQueue: scan,
        rewriteQueue: rewrite,
        repostQueue: repost,
        fbLoginQueue: fbLogin
      }
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: "status_unavailable" });
  } finally {
    await Promise.all(Object.values(queues).map((q) => q.close()));
  }
});

import { Worker } from "bullmq";
import { redisConnection } from "../queues/connection.js";
import { scanProcessor } from "../jobs/scanProcessor.js";
import { rewriteProcessor } from "../jobs/rewriteProcessor.js";
import { repostProcessor } from "../jobs/repostProcessor.js";
import { fbLoginProcessor } from "../jobs/fbLoginProcessor.js";
import { logger } from "../infra/logger.js";

export function startWorkers() {
  const scanConcurrency = Number(process.env.WORKER_CONCURRENCY_SCAN ?? 5);
  const rewriteConcurrency = Number(process.env.WORKER_CONCURRENCY_REWRITE ?? 10);
  const repostConcurrency = Number(process.env.WORKER_CONCURRENCY_REPOST ?? 5);

  logger.info(
    {
      scanConcurrency,
      rewriteConcurrency,
      repostConcurrency,
      redis: process.env.REDIS_URL
    },
    "worker_start"
  );

  const scanWorker = new Worker("scanQueue", scanProcessor, {
    connection: redisConnection,
    concurrency: scanConcurrency
  });

  const rewriteWorker = new Worker("rewriteQueue", rewriteProcessor, {
    connection: redisConnection,
    concurrency: rewriteConcurrency
  });

  const repostWorker = new Worker("repostQueue", repostProcessor, {
    connection: redisConnection,
    concurrency: repostConcurrency
  });

  const fbLoginWorker = new Worker("fbLoginQueue", fbLoginProcessor, {
    connection: redisConnection,
    concurrency: 1
  });

  for (const w of [scanWorker, rewriteWorker, repostWorker, fbLoginWorker]) {
    w.on("error", (err) => logger.error(err));
    w.on("failed", (job, err) => logger.error({ jobId: job?.id, queue: w.name, err }, "job_failed"));
    w.on("completed", (job) => logger.info({ jobId: job.id, queue: w.name }, "job_completed"));
  }

  return { scanWorker, rewriteWorker, repostWorker, fbLoginWorker };
}

import { Queue } from "bullmq";
import { redisConnection } from "./connection.js";

export type RewriteJobData = { postId: string };

export const rewriteQueue = new Queue<RewriteJobData>("rewriteQueue", {
  connection: redisConnection
});

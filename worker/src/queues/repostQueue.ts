import { Queue } from "bullmq";
import { redisConnection } from "./connection.js";

export type RepostJobData = { managedPageId: string; postId: string };

export const repostQueue = new Queue<RepostJobData>("repostQueue", {
  connection: redisConnection
});

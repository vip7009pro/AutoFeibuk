import { Queue } from "bullmq";
import { redisConnection } from "./connection.js";

export type ScanJobData = { managedPageId: string };

export const scanQueue = new Queue<ScanJobData>("scanQueue", {
  connection: redisConnection
});

import { Queue } from "bullmq";
import { redisConnection } from "./connection.js";

export type ScanJobData = { managedPageId: string; force?: boolean };

export const scanQueue = new Queue<ScanJobData>("scanQueue", {
  connection: redisConnection
});

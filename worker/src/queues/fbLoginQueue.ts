import { Queue } from "bullmq";
import { redisConnection } from "./connection.js";

export type FbLoginJobData = { userId: string; facebookPageId?: string };

export const fbLoginQueue = new Queue<FbLoginJobData>("fbLoginQueue", {
  connection: redisConnection
});

import type { ConnectionOptions } from "bullmq";

function parseRedisUrl(): ConnectionOptions {
  const raw = process.env.REDIS_URL ?? "redis://localhost:6379";
  const u = new URL(raw);
  return {
    host: u.hostname,
    port: u.port ? Number(u.port) : 6379,
    password: u.password || undefined
  };
}

export const redisConnection: ConnectionOptions = parseRedisUrl();

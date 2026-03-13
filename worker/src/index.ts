import "dotenv/config";
import { startWorkers } from "./workers/startWorkers.js";
import { syncRepeatableScanJobs } from "./scheduler/repeatable.js";
import { logger } from "./infra/logger.js";

startWorkers();

async function loop() {
  while (true) {
    try {
      await syncRepeatableScanJobs();
    } catch (e) {
      logger.error(e);
    }

    await new Promise((r) => setTimeout(r, 10_000));
  }
}

loop().catch((e) => {
  logger.error(e);
  process.exit(1);
});

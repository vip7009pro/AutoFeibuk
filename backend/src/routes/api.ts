import { Router } from "express";
import { authRouter } from "./auth.js";
import { facebookRouter } from "./facebook.js";
import { managedPagesRouter } from "./managedPages.js";
import { sourcesRouter } from "./sources.js";
import { automationRouter } from "./automation.js";
import { postsRouter } from "./posts.js";
import { statusRouter } from "./status.js";
import { manualRunsRouter } from "./manualRuns.js";
import { mediaRouter } from "./media";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/facebook", facebookRouter);
apiRouter.use("/managed-pages", managedPagesRouter);
apiRouter.use("/sources", sourcesRouter);
apiRouter.use("/automation", automationRouter);
apiRouter.use("/status", statusRouter);
apiRouter.use("/manual", manualRunsRouter);
apiRouter.use("/media", mediaRouter);
apiRouter.use("/", postsRouter);

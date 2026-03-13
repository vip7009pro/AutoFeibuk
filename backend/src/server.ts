import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

import { apiRouter } from "./routes/api.js";

export function createServer() {
  const app = express();

  app.use(helmet());

  const corsOrigin = process.env.CORS_ORIGIN ?? "http://localhost:5173";
  app.use(
    cors({
      origin: corsOrigin,
      credentials: true
    })
  );

  app.use(express.json({ limit: "2mb" }));
  app.use(morgan("dev"));

  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: 120,
      standardHeaders: "draft-7",
      legacyHeaders: false
    })
  );

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/api", apiRouter);

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: "internal_server_error" });
  });

  return app;
}

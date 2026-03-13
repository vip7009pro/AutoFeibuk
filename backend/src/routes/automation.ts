import { Router } from "express";
import { prisma } from "../db/prisma.js";
import { requireAuth } from "../middleware/auth.js";

export const automationRouter = Router();

automationRouter.use(requireAuth);

async function setPageStatus(userId: string, pageId: string, status: "running" | "paused") {
  const page = await prisma.managedPage.findFirst({ where: { id: pageId, userId } });
  if (!page) return null;

  return prisma.automationJob.upsert({
    where: { managedPageId: pageId },
    update: { status },
    create: { managedPageId: pageId, status, scanIntervalSeconds: 300 }
  });
}

automationRouter.post("/start/:pageId", async (req, res) => {
  const job = await setPageStatus(req.user!.id, req.params.pageId, "running");
  if (!job) return res.status(404).json({ error: "not_found" });
  res.json({ automationJob: job });
});

automationRouter.post("/pause/:pageId", async (req, res) => {
  const job = await setPageStatus(req.user!.id, req.params.pageId, "paused");
  if (!job) return res.status(404).json({ error: "not_found" });
  res.json({ automationJob: job });
});

automationRouter.post("/start-all", async (req, res) => {
  const pages = await prisma.managedPage.findMany({ where: { userId: req.user!.id } });
  await prisma.automationJob.updateMany({
    where: { managedPageId: { in: pages.map((p: { id: string }) => p.id) } },
    data: { status: "running" }
  });
  res.json({ ok: true });
});

automationRouter.post("/pause-all", async (req, res) => {
  const pages = await prisma.managedPage.findMany({ where: { userId: req.user!.id } });
  await prisma.automationJob.updateMany({
    where: { managedPageId: { in: pages.map((p: { id: string }) => p.id) } },
    data: { status: "paused" }
  });
  res.json({ ok: true });
});

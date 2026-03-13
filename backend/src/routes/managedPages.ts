import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { requireAuth } from "../middleware/auth.js";

export const managedPagesRouter = Router();

managedPagesRouter.use(requireAuth);

managedPagesRouter.get("/", async (req, res) => {
  const pages = await prisma.managedPage.findMany({
    where: { userId: req.user!.id },
    include: { automationJob: true }
  });
  res.json({ pages });
});

const createSchema = z.object({
  facebookPageId: z.string().min(1),
  pageName: z.string().min(1),
  pageType: z.enum(["page", "profile"]).default("page")
});

managedPagesRouter.post("/", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input", details: parsed.error.flatten() });

  const page = await prisma.managedPage.create({
    data: {
      userId: req.user!.id,
      facebookPageId: parsed.data.facebookPageId,
      pageName: parsed.data.pageName,
      pageType: parsed.data.pageType
    }
  });

  await prisma.automationJob.create({
    data: { managedPageId: page.id, status: "paused", scanIntervalSeconds: 300 }
  });

  res.status(201).json({ page });
});

const patchSchema = z.object({
  pageName: z.string().min(1).optional(),
  status: z.enum(["running", "paused"]).optional(),
  scanIntervalSeconds: z.number().int().min(60).max(86_400).optional()
});

managedPagesRouter.patch("/:id", async (req, res) => {
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input", details: parsed.error.flatten() });

  const id = req.params.id;

  const page = await prisma.managedPage.findFirst({ where: { id, userId: req.user!.id } });
  if (!page) return res.status(404).json({ error: "not_found" });

  if (parsed.data.pageName) {
    await prisma.managedPage.update({ where: { id }, data: { pageName: parsed.data.pageName } });
  }

  if (parsed.data.status || parsed.data.scanIntervalSeconds) {
    await prisma.automationJob.upsert({
      where: { managedPageId: id },
      update: {
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.scanIntervalSeconds ? { scanIntervalSeconds: parsed.data.scanIntervalSeconds } : {})
      },
      create: {
        managedPageId: id,
        status: parsed.data.status ?? "paused",
        scanIntervalSeconds: parsed.data.scanIntervalSeconds ?? 300
      }
    });
  }

  const updated = await prisma.managedPage.findUnique({ where: { id }, include: { automationJob: true } });
  res.json({ page: updated });
});

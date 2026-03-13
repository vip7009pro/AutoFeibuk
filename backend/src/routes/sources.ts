import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { requireAuth } from "../middleware/auth.js";

export const sourcesRouter = Router();

sourcesRouter.use(requireAuth);

sourcesRouter.get("/", async (req, res) => {
  const managedPageId = req.query.managedPageId?.toString();

  const sources = await prisma.sourcePage.findMany({
    where: {
      managedPage: { userId: req.user!.id },
      ...(managedPageId ? { managedPageId } : {})
    },
    orderBy: { sourcePageName: "asc" }
  });

  res.json({ sources });
});

const createSchema = z.object({
  managedPageId: z.string().min(1),
  sourcePageUrl: z.string().url(),
  sourcePageName: z.string().min(1).optional(),
  active: z.boolean().optional()
});

sourcesRouter.post("/", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_input", details: parsed.error.flatten() });

  const page = await prisma.managedPage.findFirst({
    where: { id: parsed.data.managedPageId, userId: req.user!.id }
  });
  if (!page) return res.status(404).json({ error: "managed_page_not_found" });

  const source = await prisma.sourcePage.create({
    data: {
      managedPageId: parsed.data.managedPageId,
      sourcePageUrl: parsed.data.sourcePageUrl,
      sourcePageName: parsed.data.sourcePageName ?? parsed.data.sourcePageUrl,
      active: parsed.data.active ?? true
    }
  });

  res.status(201).json({ source });
});

sourcesRouter.delete("/:id", async (req, res) => {
  const id = req.params.id;

  const source = await prisma.sourcePage.findFirst({
    where: { id, managedPage: { userId: req.user!.id } }
  });
  if (!source) return res.status(404).json({ error: "not_found" });

  await prisma.sourcePage.delete({ where: { id } });
  res.json({ ok: true });
});

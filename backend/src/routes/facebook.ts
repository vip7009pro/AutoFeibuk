import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { prisma } from "../db/prisma.js";
import { fbLoginQueue } from "../queues/fbLoginQueue.js";

export const facebookRouter = Router();

facebookRouter.use(requireAuth);

facebookRouter.post("/login", async (req, res) => {
  const job = await fbLoginQueue.add(
    "manualLogin",
    { userId: req.user!.id },
    {
      removeOnComplete: 100,
      removeOnFail: 100
    }
  );

  res.json({ ok: true, jobId: job.id, name: job.name });
});

const switchSchema = z.object({
  facebookPageId: z.string().min(1)
});

facebookRouter.post("/switch-identity", async (req, res) => {
  const parsed = switchSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "invalid_input", details: parsed.error.flatten() });
  }

  const job = await fbLoginQueue.add(
    "switchIdentity",
    { userId: req.user!.id, facebookPageId: parsed.data.facebookPageId },
    {
      removeOnComplete: 100,
      removeOnFail: 100
    }
  );

  res.json({ ok: true, jobId: job.id, name: job.name });
});

facebookRouter.get("/pages", async (req, res) => {
  const fbMode = process.env.FB_MODE ?? "mock";

  if (fbMode === "mock") {
    return res.json({
      pages: [
        { facebookPageId: "mock_page_1", pageName: "Tech News VN", pageType: "page" },
        { facebookPageId: "mock_page_2", pageName: "Gadget Daily", pageType: "page" }
      ]
    });
  }

  const pages = await prisma.managedPage.findMany({
    where: { userId: req.user!.id },
    select: { facebookPageId: true, pageName: true, pageType: true }
  });

  res.json({ pages });
});

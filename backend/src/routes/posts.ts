import { Router } from "express";
import { prisma } from "../db/prisma.js";
import { requireAuth } from "../middleware/auth.js";

export const postsRouter = Router();

postsRouter.use(requireAuth);

postsRouter.get("/posts", async (req, res) => {
  const managedPageId = req.query.managedPageId?.toString();

  const posts = await prisma.post.findMany({
    where: {
      sourcePage: {
        managedPage: {
          userId: req.user!.id,
          ...(managedPageId ? { id: managedPageId } : {})
        }
      }
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      sourcePage: { select: { sourcePageName: true, sourcePageUrl: true, managedPageId: true } },
      reposts: true
    }
  });

  res.json({ posts });
});

postsRouter.get("/reposts", async (req, res) => {
  const managedPageId = req.query.managedPageId?.toString();

  const reposts = await prisma.repost.findMany({
    where: {
      managedPage: {
        userId: req.user!.id,
        ...(managedPageId ? { id: managedPageId } : {})
      }
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      managedPage: { select: { pageName: true, facebookPageId: true } },
      post: { select: { originalContent: true, rewrittenContent: true, facebookPostId: true } }
    }
  });

  res.json({ reposts });
});

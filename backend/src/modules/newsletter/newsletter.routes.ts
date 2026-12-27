import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../prisma/client";
import { AppError } from "../../common/errors/AppError";
import { requireAuth } from "../../middleware/auth.middleware";
import { requireAdminPermission } from "../user-management/user-management.service";

const router = Router();

router.post("/newsletter-subscriptions", async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.string().trim().email().max(254) }).parse(req.body);
    const normalizedEmail = email.toLowerCase();
    await prisma.newsletterSubscriber.upsert({
      where: { email: normalizedEmail },
      update: {},
      create: { email: normalizedEmail },
      select: { id: true }
    });
    res.status(201).json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) return next(new AppError(error.issues[0]?.message ?? "Enter a valid email address", 400, "VALIDATION_ERROR"));
    next(error);
  }
});

router.get("/admin/newsletter-subscriptions", requireAuth, async (req, res, next) => {
  try {
    await requireAdminPermission(req.user!.userId, "VIEW");
    const query = z.object({
      q: z.string().trim().max(254).optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(25)
    }).parse(req.query);
    const where = query.q ? { email: { contains: query.q.toLowerCase(), mode: "insensitive" as const } } : undefined;
    const [items, total] = await Promise.all([
      prisma.newsletterSubscriber.findMany({ where, orderBy: { createdAt: "desc" }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
      prisma.newsletterSubscriber.count({ where })
    ]);
    res.json({ items, total, page: query.page, pageSize: query.pageSize, totalPages: Math.max(1, Math.ceil(total / query.pageSize)) });
  } catch (error) {
    if (error instanceof z.ZodError) return next(new AppError(error.issues[0]?.message ?? "Invalid newsletter search", 400, "VALIDATION_ERROR"));
    next(error);
  }
});

export { router as newsletterRoutes };

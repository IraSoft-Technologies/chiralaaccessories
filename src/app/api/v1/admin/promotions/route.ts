import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";

export async function GET() {
  try {
    await requireAdminAny([
      PERMISSIONS.PROMOTIONS_VIEW,
      PERMISSIONS.PROMOTIONS_MANAGE,
      PERMISSIONS.BANNERS_PUBLISH,
    ]);
    const [promotions, banners] = await Promise.all([
      prisma.promotion.findMany({
        orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }],
        include: { category: { select: { id: true, name: true } } },
      }),
      prisma.homepageBanner.findMany({
        orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }],
      }),
    ]);
    return ok({ promotions, banners });
  } catch (err) {
    return handleApiError(err);
  }
}

export const bannerFieldsSchema = z.object({
  title: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().max(300).optional().nullable(),
  imageUrl: z.string().trim().min(1).max(500),
  mobileImageUrl: z.string().trim().max(500).optional().nullable(),
  ctaLabel: z.string().trim().max(60).optional().nullable(),
  ctaUrl: z.string().trim().max(300).optional().nullable(),
  placement: z.enum(["HERO", "PROMO_PRIMARY", "PROMO_SECONDARY", "FLASH_SALE", "MEMBERSHIP"]).default("HERO"),
  displayOrder: z.coerce.number().int().min(0).default(0),
  startAt: z.string().optional().nullable(),
  endAt: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const promotionFieldsSchema = z.object({
  title: z.string().trim().min(2).max(140),
  message: z.string().trim().min(2).max(300),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  categoryId: z.string().uuid().optional().nullable(),
  ctaLabel: z.string().trim().max(60).optional().nullable(),
  ctaUrl: z.string().trim().max(300).optional().nullable(),
  badgeText: z.string().trim().max(40).optional().nullable(),
  isAnnouncement: z.boolean().default(false),
  startAt: z.string().optional().nullable(),
  endAt: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
  displayOrder: z.coerce.number().int().min(0).default(0),
});

const createSchema = z.discriminatedUnion("kind", [
  bannerFieldsSchema.extend({ kind: z.literal("BANNER") }),
  promotionFieldsSchema.extend({ kind: z.literal("PROMOTION") }),
]);

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.PROMOTIONS_CREATE,
      PERMISSIONS.PROMOTIONS_MANAGE,
    ]);
    const parsed = createSchema.parse(await req.json());

    if (parsed.kind === "BANNER") {
      const { kind: _k, startAt, endAt, ...data } = parsed;
      const banner = await prisma.homepageBanner.create({
        data: {
          ...data,
          startAt: startAt ? new Date(startAt) : null,
          endAt: endAt ? new Date(endAt) : null,
        },
      });
      await recordAuditLog({
        adminUserId: admin.id,
        action: "BANNER_CREATED",
        entityType: "HomepageBanner",
        entityId: banner.id,
        summary: `Created banner "${banner.title}" (${banner.placement})`,
      });
      return created({ banner });
    }

    const { kind: _k, startAt, endAt, ...data } = parsed;
    const promotion = await prisma.promotion.create({
      data: {
        ...data,
        categoryId: data.categoryId || null,
        imageUrl: data.imageUrl || null,
        startAt: startAt ? new Date(startAt) : null,
        endAt: endAt ? new Date(endAt) : null,
      },
      include: { category: { select: { id: true, name: true } } },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "PROMOTION_CREATED",
      entityType: "Promotion",
      entityId: promotion.id,
      summary: `Created promotion "${promotion.title}"`,
    });
    return created({ promotion });
  } catch (err) {
    return handleApiError(err);
  }
}

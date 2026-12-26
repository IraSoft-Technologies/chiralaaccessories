import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";

export async function GET() {
  try {
    await requireAdmin(PERMISSIONS.PROMOTIONS_MANAGE);
    const [promotions, banners] = await Promise.all([
      prisma.promotion.findMany({ orderBy: { displayOrder: "asc" } }),
      prisma.homepageBanner.findMany({ orderBy: { displayOrder: "asc" } }),
    ]);
    return ok({ promotions, banners });
  } catch (err) {
    return handleApiError(err);
  }
}

const createBannerOrPromoSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("BANNER"),
    title: z.string().trim().min(2).max(160),
    subtitle: z.string().trim().max(300).optional().nullable(),
    imageUrl: z.string().trim().min(1).max(500),
    ctaLabel: z.string().trim().max(60).optional().nullable(),
    ctaUrl: z.string().trim().max(300).optional().nullable(),
    placement: z.enum(["HERO", "PROMO_PRIMARY", "PROMO_SECONDARY", "FLASH_SALE", "MEMBERSHIP"]).default("HERO"),
    displayOrder: z.coerce.number().int().min(0).default(0),
    isActive: z.boolean().default(true),
  }),
  z.object({
    kind: z.literal("PROMOTION"),
    title: z.string().trim().min(2).max(140),
    message: z.string().trim().min(2).max(300),
    isAnnouncement: z.boolean().default(true),
    isActive: z.boolean().default(true),
    displayOrder: z.coerce.number().int().min(0).default(0),
  }),
]);

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    await requireAdmin(PERMISSIONS.PROMOTIONS_MANAGE);
    const parsed = createBannerOrPromoSchema.parse(await req.json());
    if (parsed.kind === "BANNER") {
      const { kind: _k, ...data } = parsed;
      const banner = await prisma.homepageBanner.create({ data });
      return created({ banner });
    }
    const { kind: _k, ...data } = parsed;
    const promotion = await prisma.promotion.create({ data });
    return created({ promotion });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSchema = z.object({
  kind: z.enum(["BANNER", "PROMOTION"]),
  id: z.string().uuid(),
  isActive: z.boolean(),
});

export async function PATCH(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    await requireAdmin(PERMISSIONS.PROMOTIONS_MANAGE);
    const parsed = patchSchema.parse(await req.json());
    if (parsed.kind === "BANNER") {
      const banner = await prisma.homepageBanner.update({
        where: { id: parsed.id },
        data: { isActive: parsed.isActive },
      });
      return ok({ banner });
    }
    const promotion = await prisma.promotion.update({
      where: { id: parsed.id },
      data: { isActive: parsed.isActive },
    });
    return ok({ promotion });
  } catch (err) {
    return handleApiError(err);
  }
}

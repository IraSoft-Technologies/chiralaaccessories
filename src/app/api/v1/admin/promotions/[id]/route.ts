import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";
import { bannerFieldsSchema, promotionFieldsSchema } from "../route";

const patchSchema = z.discriminatedUnion("kind", [
  bannerFieldsSchema.partial().extend({ kind: z.literal("BANNER") }),
  promotionFieldsSchema.partial().extend({ kind: z.literal("PROMOTION") }),
]);

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.PROMOTIONS_EDIT,
      PERMISSIONS.PROMOTIONS_PUBLISH,
      PERMISSIONS.BANNERS_PUBLISH,
      PERMISSIONS.PROMOTIONS_MANAGE,
    ]);
    const { id } = await context.params;
    const parsed = patchSchema.parse(await req.json());

    if (parsed.kind === "BANNER") {
      const { kind: _k, startAt, endAt, ...rest } = parsed;
      const banner = await prisma.homepageBanner.update({
        where: { id },
        data: {
          ...rest,
          ...(startAt !== undefined ? { startAt: startAt ? new Date(startAt) : null } : {}),
          ...(endAt !== undefined ? { endAt: endAt ? new Date(endAt) : null } : {}),
        },
      });
      await recordAuditLog({
        adminUserId: admin.id,
        action: "BANNER_UPDATED",
        entityType: "HomepageBanner",
        entityId: id,
        summary: `Updated banner "${banner.title}" (active=${banner.isActive})`,
      });
      return ok({ banner });
    }

    const { kind: _k, startAt, endAt, ...rest } = parsed;
    const promotion = await prisma.promotion.update({
      where: { id },
      data: {
        ...rest,
        ...(rest.categoryId !== undefined ? { categoryId: rest.categoryId || null } : {}),
        ...(startAt !== undefined ? { startAt: startAt ? new Date(startAt) : null } : {}),
        ...(endAt !== undefined ? { endAt: endAt ? new Date(endAt) : null } : {}),
      },
      include: { category: { select: { id: true, name: true } } },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "PROMOTION_UPDATED",
      entityType: "Promotion",
      entityId: id,
      summary: `Updated promotion "${promotion.title}" (active=${promotion.isActive})`,
    });
    return ok({ promotion });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.PROMOTIONS_DELETE,
      PERMISSIONS.PROMOTIONS_MANAGE,
    ]);
    const { id } = await context.params;
    const kind = new URL(req.url).searchParams.get("kind") || "PROMOTION";

    if (kind === "BANNER") {
      await prisma.homepageBanner.delete({ where: { id } });
      await recordAuditLog({
        adminUserId: admin.id,
        action: "BANNER_DELETED",
        entityType: "HomepageBanner",
        entityId: id,
        summary: "Deleted homepage banner",
      });
      return ok({ deleted: true, kind: "BANNER", id });
    }

    await prisma.promotion.delete({ where: { id } });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "PROMOTION_DELETED",
      entityType: "Promotion",
      entityId: id,
      summary: "Deleted promotional campaign",
    });
    return ok({ deleted: true, kind: "PROMOTION", id });
  } catch (err) {
    return handleApiError(err);
  }
}

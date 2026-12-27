import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { couponSchema } from "@/lib/validators";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";
import { AppError, NotFoundError } from "@/lib/errors";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.COUPONS_EDIT,
      PERMISSIONS.PROMOTIONS_MANAGE,
    ]);
    const { id } = await context.params;
    const existing = await prisma.coupon.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Coupon not found.");

    const parsed = couponSchema.partial().parse(await req.json());
    const nextStart = parsed.startAt ? new Date(parsed.startAt) : existing.startAt;
    const nextEnd = parsed.endAt ? new Date(parsed.endAt) : existing.endAt;
    if (nextEnd <= nextStart) {
      throw new AppError("Coupon end date must be after start date.");
    }

    const coupon = await prisma.coupon.update({
      where: { id },
      data: {
        ...parsed,
        ...(parsed.categoryId !== undefined ? { categoryId: parsed.categoryId || null } : {}),
        ...(parsed.startAt ? { startAt: nextStart } : {}),
        ...(parsed.endAt ? { endAt: nextEnd } : {}),
      },
      include: {
        category: { select: { id: true, name: true } },
        _count: { select: { redemptions: true } },
      },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "COUPON_UPDATED",
      entityType: "Coupon",
      entityId: id,
      summary: `Updated coupon ${coupon.code} (active=${coupon.isActive})`,
    });
    return ok({ coupon });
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
      PERMISSIONS.COUPONS_DELETE,
      PERMISSIONS.PROMOTIONS_MANAGE,
    ]);
    const { id } = await context.params;
    const existing = await prisma.coupon.findUnique({
      where: { id },
      include: { _count: { select: { redemptions: true, orders: true } } },
    });
    if (!existing) throw new NotFoundError("Coupon not found.");

    if (existing._count.redemptions > 0 || existing._count.orders > 0) {
      const deactivated = await prisma.coupon.update({
        where: { id },
        data: { isActive: false },
      });
      await recordAuditLog({
        adminUserId: admin.id,
        action: "COUPON_DEACTIVATED",
        entityType: "Coupon",
        entityId: id,
        summary: `Soft-deactivated coupon ${existing.code} (linked to order history)`,
      });
      return ok({ deleted: false, deactivated: true, coupon: deactivated });
    }

    await prisma.coupon.delete({ where: { id } });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "COUPON_DELETED",
      entityType: "Coupon",
      entityId: id,
      summary: `Deleted coupon ${existing.code}`,
    });
    return ok({ deleted: true, deactivated: false, id });
  } catch (err) {
    return handleApiError(err);
  }
}

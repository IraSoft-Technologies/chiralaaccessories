import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError } from "@/lib/api-response";
import { couponSchema } from "@/lib/validators";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";
import { AppError } from "@/lib/errors";

export async function GET() {
  try {
    await requireAdminAny([
      PERMISSIONS.COUPONS_VIEW,
      PERMISSIONS.PROMOTIONS_MANAGE,
    ]);
    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { id: true, name: true } },
        _count: { select: { redemptions: true } },
      },
    });
    return ok({ coupons });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.COUPONS_CREATE,
      PERMISSIONS.PROMOTIONS_MANAGE,
    ]);
    const parsed = couponSchema.parse(await req.json());
    const startAt = new Date(parsed.startAt);
    const endAt = new Date(parsed.endAt);
    if (endAt <= startAt) {
      throw new AppError("Coupon end date must be after start date.");
    }
    const existing = await prisma.coupon.findUnique({ where: { code: parsed.code } });
    if (existing) {
      throw new AppError(`Coupon code "${parsed.code}" already exists.`, 409, "DUPLICATE_COUPON");
    }

    const coupon = await prisma.coupon.create({
      data: {
        ...parsed,
        categoryId: parsed.categoryId ?? null,
        maxDiscountAmount: parsed.maxDiscountAmount ?? null,
        usageLimitTotal: parsed.usageLimitTotal ?? null,
        usageLimitPerUser: parsed.usageLimitPerUser ?? null,
        startAt,
        endAt,
      },
      include: {
        category: { select: { id: true, name: true } },
        _count: { select: { redemptions: true } },
      },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "COUPON_CREATED",
      entityType: "Coupon",
      entityId: coupon.id,
      summary: `Created coupon ${coupon.code} (${coupon.discountType} ${Number(coupon.discountValue)})`,
    });
    return created({ coupon });
  } catch (err) {
    return handleApiError(err);
  }
}

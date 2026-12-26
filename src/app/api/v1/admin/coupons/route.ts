import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError } from "@/lib/api-response";
import { couponSchema } from "@/lib/validators";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";

export async function GET() {
  try {
    await requireAdmin(PERMISSIONS.PROMOTIONS_MANAGE);
    const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
    return ok({ coupons });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    await requireAdmin(PERMISSIONS.PROMOTIONS_MANAGE);
    const parsed = couponSchema.parse(await req.json());
    const coupon = await prisma.coupon.create({
      data: {
        ...parsed,
        startAt: new Date(parsed.startAt),
        endAt: new Date(parsed.endAt),
      },
    });
    return created({ coupon });
  } catch (err) {
    return handleApiError(err);
  }
}

const toggleSchema = z.object({ id: z.string().uuid(), isActive: z.boolean() });

export async function PATCH(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    await requireAdmin(PERMISSIONS.PROMOTIONS_MANAGE);
    const parsed = toggleSchema.parse(await req.json());
    const coupon = await prisma.coupon.update({
      where: { id: parsed.id },
      data: { isActive: parsed.isActive },
    });
    return ok({ coupon });
  } catch (err) {
    return handleApiError(err);
  }
}

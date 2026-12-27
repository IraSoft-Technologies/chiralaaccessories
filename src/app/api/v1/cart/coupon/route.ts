import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentCustomer, getGuestCartToken } from "@/lib/auth";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { AppError } from "@/lib/errors";

const couponReqSchema = z.object({
  code: z.string().trim().max(40).nullable(),
});

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const parsed = couponReqSchema.parse(await req.json());
    const customer = await getCurrentCustomer();
    const guestToken = customer ? null : await getGuestCartToken();
    const cart = await prisma.cart.findFirst({
      where: customer ? { customerId: customer.id } : { guestToken: guestToken ?? "" },
      include: { items: { include: { product: { select: { categoryId: true } } } } },
    });
    if (!cart) throw new AppError("Cart is empty.");

    if (!parsed.code) {
      await prisma.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
      return ok({ couponCode: null });
    }

    const now = new Date();
    const normalized = parsed.code.toUpperCase();
    const coupon = await prisma.coupon.findUnique({ where: { code: normalized } });
    if (!coupon || !coupon.isActive || coupon.startAt > now || coupon.endAt <= now) {
      throw new AppError("Coupon code is invalid or expired.");
    }
    if (coupon.membersOnly && !customer?.activeMembership) {
      throw new AppError("This coupon is exclusive to active paid members.");
    }
    if (
      coupon.categoryId &&
      !cart.items.some((i) => i.product.categoryId === coupon.categoryId)
    ) {
      throw new AppError("Add an eligible product from the coupon's category to apply it.");
    }

    await prisma.cart.update({
      where: { id: cart.id },
      data: { couponCode: normalized },
    });

    return ok({ couponCode: normalized, title: coupon.title });
  } catch (err) {
    return handleApiError(err);
  }
}

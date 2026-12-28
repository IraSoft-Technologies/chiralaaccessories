import { prisma } from "@/lib/prisma";
import { getCurrentCustomer, getGuestCartToken } from "@/lib/auth";
import { ok, handleApiError } from "@/lib/api-response";
import { roundMoney } from "@/lib/utils";
import {
  calculateCouponDiscount,
  calculateEffectivePrice,
} from "@/services/pricing.service";

export async function GET(req: Request) {
  try {
    const summaryOnly = new URL(req.url).searchParams.get("summary") === "1";
    const customer = await getCurrentCustomer();
    const guestToken = customer ? null : await getGuestCartToken();

    if (!customer && !guestToken) {
      return ok({
        items: [],
        couponCode: null,
        couponDiscount: 0,
        subtotal: 0,
        totalSavings: 0,
        itemCount: 0,
        isMember: false,
        codAllowed: true,
        codBlockedItems: [],
      });
    }

    if (summaryOnly) {
      const cartSummary = await prisma.cart.findFirst({
        where: customer ? { customerId: customer.id } : { guestToken: guestToken! },
        select: { id: true },
      });
      if (!cartSummary) {
        return ok({ itemCount: 0, isMember: Boolean(customer?.activeMembership) });
      }
      const agg = await prisma.cartItem.aggregate({
        where: { cartId: cartSummary.id },
        _sum: { quantity: true },
      });
      return ok({
        itemCount: agg._sum.quantity ?? 0,
        isMember: Boolean(customer?.activeMembership),
      });
    }

    const now = new Date();
    const cart = await prisma.cart.findFirst({
      where: customer ? { customerId: customer.id } : { guestToken: guestToken! },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
          include: {
            variant: true,
            product: {
              include: {
                images: {
                  orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }],
                  take: 1,
                },
                inventories: {
                  select: { quantityOnHand: true, quantityReserved: true },
                },
                flashSaleItems: {
                  where: {
                    isActive: true,
                    flashSale: {
                      status: "ACTIVE",
                      startAt: { lte: now },
                      endAt: { gt: now },
                    },
                  },
                  include: { flashSale: true },
                },
              },
            },
          },
        },
      },
    });

    if (!cart) {
      return ok({
        items: [],
        couponCode: null,
        couponDiscount: 0,
        subtotal: 0,
        totalSavings: 0,
        itemCount: 0,
        isMember: Boolean(customer?.activeMembership),
        codAllowed: true,
        codBlockedItems: [],
      });
    }

    const memberCtx = customer?.activeMembership
      ? {
          id: customer.activeMembership.id,
          discountMode: customer.activeMembership.discountMode,
          discountValue: customer.activeMembership.discountValue,
        }
      : null;

    let subtotal = 0;
    let totalSavings = 0;
    let itemCount = 0;

    const items = cart.items.map((item) => {
      const p = item.product;
      const v = item.variant;
      const matchingFlash =
        p.flashSaleItems.find(
          (fi) => (fi.variantId ?? "") === (item.variantId ?? "")
        ) ?? p.flashSaleItems.find((fi) => !fi.variantId);
      const effective = calculateEffectivePrice({
        product: {
          mrp: Number(v?.mrp ?? p.mrp),
          regularPrice: Number(v?.regularPrice ?? p.regularPrice),
          memberPrice: Number(v?.memberPrice ?? p.memberPrice),
        },
        membership: memberCtx,
        flashSaleItem: matchingFlash
          ? {
              id: matchingFlash.id,
              flashSaleId: matchingFlash.flashSaleId,
              flashSaleName: matchingFlash.flashSale.name,
              flashPrice: Number(matchingFlash.flashPrice),
              memberFlashPrice: matchingFlash.memberFlashPrice
                ? Number(matchingFlash.memberFlashPrice)
                : null,
              maxQuantity: matchingFlash.maxQuantity,
              reservedQuantity: matchingFlash.reservedQuantity,
              soldQuantity: matchingFlash.soldQuantity,
              perCustomerLimit: matchingFlash.perCustomerLimit,
              stackWithMember: matchingFlash.flashSale.stackWithMember,
              membersOnly: matchingFlash.flashSale.membersOnly,
              startAt: matchingFlash.flashSale.startAt,
              endAt: matchingFlash.flashSale.endAt,
            }
          : null,
        now,
      });

      const onHand = p.inventories.reduce((a, i) => a + i.quantityOnHand, 0);
      const reserved = p.inventories.reduce((a, i) => a + i.quantityReserved, 0);
      const availableStock = p.trackInventory ? Math.max(0, onHand - reserved) : 999;

      const lineTotal = roundMoney(effective.finalPrice * item.quantity);
      subtotal = roundMoney(subtotal + lineTotal);
      totalSavings = roundMoney(totalSavings + effective.savingsVsMrp * item.quantity);
      itemCount += item.quantity;

      return {
        id: item.id,
        productId: p.id,
        variantId: item.variantId,
        productCode: p.productCode,
        name: p.name,
        slug: p.slug,
        imageUrl: p.images[0]?.url || "/images/handbag-tan.jpg",
        quantity: item.quantity,
        availableStock,
        inStock: availableStock >= item.quantity,
        codEligible: p.codEligible,
        pricing: effective,
        lineTotal,
      };
    });

    const codBlockedItems = Array.from(
      new Set(items.filter((i) => !i.codEligible).map((i) => i.name))
    );
    const codAllowed = codBlockedItems.length === 0;

    let couponDiscount = 0;
    let couponError: string | null = null;
    if (cart.couponCode) {
      const coupon = await prisma.coupon.findUnique({
        where: { code: cart.couponCode.toUpperCase() },
      });
      if (coupon && coupon.isActive && coupon.startAt <= now && coupon.endAt > now) {
        const res = calculateCouponDiscount({
          subtotal,
          discountType: coupon.discountType,
          discountValue: Number(coupon.discountValue),
          minOrderAmount: Number(coupon.minOrderAmount),
          maxDiscountAmount: coupon.maxDiscountAmount
            ? Number(coupon.maxDiscountAmount)
            : null,
          membersOnly: coupon.membersOnly,
          isMember: Boolean(memberCtx),
        });
        if (res.eligible) couponDiscount = res.discount;
        else couponError = res.reason ?? "Coupon no longer eligible";
      } else {
        couponError = "Coupon expired or invalid";
      }
    }

    return ok({
      items,
      couponCode: cart.couponCode,
      couponDiscount,
      couponError,
      subtotal,
      totalSavings,
      estimatedTotal: roundMoney(Math.max(0, subtotal - couponDiscount)),
      itemCount,
      isMember: Boolean(memberCtx),
      codAllowed,
      codBlockedItems,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

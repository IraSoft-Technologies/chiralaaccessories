import type { DeliveryType, OrderSource, PaymentMethod } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getEnv } from "@/lib/env";
import { AppError, NotFoundError } from "@/lib/errors";
import { generateCode, roundMoney } from "@/lib/utils";
import { createPaymentOrder } from "@/integrations/razorpay";
import { calculateCouponDiscount, calculateEffectivePrice } from "./pricing.service";
import {
  convertOrderReservationsToSaleTx,
  getDefaultLocationId,
  reserveStockTx,
} from "./inventory.service";
import { calculateShippingQuote } from "./shipping.service";
import {
  dispatchCustomerNotification,
  dispatchNotification,
} from "./notification.service";

export interface CreateOrderAddressInput {
  recipientName: string;
  mobileNumber: string;
  line1: string;
  line2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  pincode: string;
  country?: string;
}

export interface CreateOrderLineInput {
  productId: string;
  variantId?: string | null;
  quantity: number;
}

/**
 * Core unified order creation engine used by Website Checkout, WhatsApp Enquiry
 * conversion, and Admin manual orders.
 * ALWAYS recalculates prices, membership discounts, flash sales, coupons,
 * shipping, and atomic stock reservations on the server.
 */
export async function createOrderFromLines(params: {
  customerId: string;
  source: OrderSource;
  lines: CreateOrderLineInput[];
  address: CreateOrderAddressInput;
  deliveryType: DeliveryType;
  paymentMethod: PaymentMethod;
  couponCode?: string | null;
  manualReferenceUtr?: string | null;
  customerNotes?: string | null;
  adminNotes?: string | null;
  clearCart?: boolean;
  autoConfirmCodOrAdmin?: boolean;
  adminUserId?: string | null;
  whatsappEnquiryId?: string | null;
}) {
  if (!params.lines.length) {
    throw new AppError("Order must contain at least one product.", 400, "EMPTY_ORDER");
  }

  const now = new Date();
  const env = getEnv();

  const customer = await prisma.customer.findUnique({
    where: { id: params.customerId },
    include: {
      memberships: {
        where: {
          status: "ACTIVE",
          OR: [{ endDate: null }, { endDate: { gt: now } }],
        },
        orderBy: { endDate: "desc" },
        take: 1,
        include: { plan: true },
      },
    },
  });
  if (!customer) throw new NotFoundError("Customer not found");

  const activeMembership = customer.memberships[0] ?? null;
  const memberCtx = activeMembership
    ? {
        id: activeMembership.id,
        discountMode: activeMembership.plan.discountMode,
        discountValue: Number(activeMembership.plan.discountValue),
      }
    : null;

  const productIds = Array.from(new Set(params.lines.map((l) => l.productId)));
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    include: {
      images: { orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }], take: 1 },
      variants: true,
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
  });

  const productMap = new Map(products.map((p) => [p.id, p]));

  let subtotal = 0;
  let totalDiscountVsMrp = 0;
  let totalWeightGrams = 0;

  const computedItems = params.lines.map((line) => {
    const product = productMap.get(line.productId);
    if (!product || product.status !== "PUBLISHED") {
      throw new AppError(
        `Product is unavailable for purchase.`,
        400,
        "PRODUCT_UNAVAILABLE"
      );
    }

    const variant = line.variantId
      ? product.variants.find((v) => v.id === line.variantId && v.isActive)
      : null;
    if (line.variantId && !variant) {
      throw new AppError("Selected product variant is unavailable.", 400, "VARIANT_UNAVAILABLE");
    }

    const matchingFlash =
      product.flashSaleItems.find(
        (fi) => (fi.variantId ?? "") === (line.variantId ?? "")
      ) ?? product.flashSaleItems.find((fi) => !fi.variantId);

    const effective = calculateEffectivePrice({
      product: {
        mrp: Number(variant?.mrp ?? product.mrp),
        regularPrice: Number(variant?.regularPrice ?? product.regularPrice),
        memberPrice: Number(variant?.memberPrice ?? product.memberPrice),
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

    if (
      effective.flashSaleItemId &&
      matchingFlash?.perCustomerLimit &&
      line.quantity > matchingFlash.perCustomerLimit
    ) {
      throw new AppError(
        `Maximum ${matchingFlash.perCustomerLimit} unit(s) allowed per customer for ${product.name}.`,
        400,
        "FLASH_LIMIT_EXCEEDED"
      );
    }

    const lineTotal = roundMoney(effective.finalPrice * line.quantity);
    const lineDiscount = roundMoney(
      Math.max(0, (effective.mrp - effective.finalPrice) * line.quantity)
    );
    subtotal = roundMoney(subtotal + lineTotal);
    totalDiscountVsMrp = roundMoney(totalDiscountVsMrp + lineDiscount);
    totalWeightGrams += (product.weightGrams ?? 400) * line.quantity;

    return {
      productId: product.id,
      variantId: variant?.id ?? null,
      trackInventory: product.trackInventory,
      flashSaleItemId: effective.flashSaleItemId,
      productNameSnapshot: product.name,
      productCodeSnapshot: product.productCode,
      skuSnapshot: variant?.sku ?? product.sku,
      variantLabelSnapshot: variant?.label ?? null,
      imageUrlSnapshot: product.images[0]?.url ?? null,
      mrpSnapshot: effective.mrp,
      regularPriceSnapshot: effective.regularPrice,
      memberPriceSnapshot: effective.displayMemberPrice,
      priceType: effective.priceType,
      quantity: line.quantity,
      unitPrice: effective.finalPrice,
      discountAmount: lineDiscount,
      lineTotal,
    };
  });

  // Coupon validation
  let couponId: string | null = null;
  let couponDiscount = 0;
  if (params.couponCode) {
    const coupon = await prisma.coupon.findUnique({
      where: { code: params.couponCode.toUpperCase() },
    });
    if (!coupon || !coupon.isActive || coupon.startAt > now || coupon.endAt <= now) {
      throw new AppError("Coupon code is invalid or expired.", 400, "INVALID_COUPON");
    }
    if (coupon.usageLimitTotal !== null && coupon.usedCount >= coupon.usageLimitTotal) {
      throw new AppError("Coupon usage limit has been reached.", 400, "COUPON_EXHAUSTED");
    }
    if (coupon.usageLimitPerUser !== null) {
      const userUses = await prisma.couponRedemption.count({
        where: { couponId: coupon.id, customerId: customer.id },
      });
      if (userUses >= coupon.usageLimitPerUser) {
        throw new AppError("You have already used this coupon.", 400, "COUPON_LIMIT_USER");
      }
    }
    let eligibleSubtotal = subtotal;
    if (coupon.categoryId) {
      eligibleSubtotal = roundMoney(
        computedItems
          .filter((i) => productMap.get(i.productId)?.categoryId === coupon.categoryId)
          .reduce((sum, i) => sum + i.lineTotal, 0)
      );
      if (eligibleSubtotal <= 0) {
        throw new AppError(
          "This coupon applies only to products in its designated category.",
          400,
          "COUPON_CATEGORY_MISMATCH"
        );
      }
    }
    const check = calculateCouponDiscount({
      subtotal: eligibleSubtotal,
      discountType: coupon.discountType,
      discountValue: Number(coupon.discountValue),
      minOrderAmount: Number(coupon.minOrderAmount),
      maxDiscountAmount: coupon.maxDiscountAmount
        ? Number(coupon.maxDiscountAmount)
        : null,
      membersOnly: coupon.membersOnly,
      isMember: Boolean(activeMembership),
    });
    if (!check.eligible) {
      throw new AppError(check.reason || "Coupon not eligible.", 400, "COUPON_INELIGIBLE");
    }
    couponId = coupon.id;
    couponDiscount = check.discount;
  }

  // Per-product COD eligibility check (cannot be bypassed from frontend)
  const prepaidOnlyProducts = Array.from(
    new Set(
      computedItems
        .filter((i) => !productMap.get(i.productId)?.codEligible)
        .map((i) => i.productNameSnapshot)
    )
  );
  if (params.paymentMethod === "COD" && prepaidOnlyProducts.length > 0) {
    throw new AppError(
      `Cash on Delivery is not available for: ${prepaidOnlyProducts.join(", ")}. Please choose a prepaid payment method (UPI / Razorpay).`,
      400,
      "COD_NOT_ELIGIBLE_FOR_PRODUCT"
    );
  }

  // Shipping charge calculation
  const shippingQuote = await calculateShippingQuote({
    pincode: params.address.pincode,
    deliveryType: params.deliveryType,
    subtotal: Math.max(0, subtotal - couponDiscount),
    paymentMethod: params.paymentMethod,
    weightGrams: totalWeightGrams,
    memberHasFreeLocalDelivery: Boolean(activeMembership?.plan.freeLocalDelivery),
  });

  if (!shippingQuote.serviceable) {
    throw new AppError(
      `Delivery (${params.deliveryType}) is not available for pincode ${params.address.pincode}.`,
      400,
      "PINCODE_NOT_SERVICEABLE"
    );
  }
  if (params.paymentMethod === "COD" && !shippingQuote.codAvailable) {
    throw new AppError(
      "Cash on Delivery is not available for this delivery zone.",
      400,
      "COD_NOT_AVAILABLE"
    );
  }

  const shippingCharge = shippingQuote.totalCharge;
  const grandTotal = roundMoney(Math.max(0, subtotal - couponDiscount + shippingCharge));
  const orderNumber = generateCode("CA-ORD");

  const reservationMinutes =
    params.paymentMethod === "MANUAL_UPI"
      ? env.MANUAL_UPI_RESERVATION_MINUTES
      : env.STOCK_RESERVATION_MINUTES;
  const reservationExpiresAt = new Date(Date.now() + reservationMinutes * 60 * 1000);

  const isCodAutoConfirm =
    params.paymentMethod === "COD" && (params.autoConfirmCodOrAdmin ?? true);

  // Short atomic PostgreSQL transaction for order + stock reservation + coupon
  const createdOrder = await prisma.$transaction(async (tx) => {
    const locationId = await getDefaultLocationId(tx);

    const order = await tx.order.create({
      data: {
        orderNumber,
        customerId: customer.id,
        membershipId: activeMembership?.id ?? null,
        couponId,
        source: params.source,
        orderStatus: isCodAutoConfirm ? "CONFIRMED" : "PENDING",
        paymentMethod: params.paymentMethod,
        paymentStatus:
          params.paymentMethod === "MANUAL_UPI"
            ? "AWAITING_VERIFICATION"
            : "PENDING",
        deliveryType: params.deliveryType,
        subtotal,
        discountTotal: totalDiscountVsMrp,
        couponDiscount,
        shippingCharge,
        grandTotal,
        customerNotes: params.customerNotes ?? null,
        adminNotes: params.adminNotes ?? null,
        reservationExpiresAt: isCodAutoConfirm ? null : reservationExpiresAt,
        items: {
          create: computedItems.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            flashSaleItemId: i.flashSaleItemId,
            productNameSnapshot: i.productNameSnapshot,
            productCodeSnapshot: i.productCodeSnapshot,
            skuSnapshot: i.skuSnapshot,
            variantLabelSnapshot: i.variantLabelSnapshot,
            imageUrlSnapshot: i.imageUrlSnapshot,
            mrpSnapshot: i.mrpSnapshot,
            regularPriceSnapshot: i.regularPriceSnapshot,
            memberPriceSnapshot: i.memberPriceSnapshot,
            priceType: i.priceType,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            discountAmount: i.discountAmount,
            lineTotal: i.lineTotal,
          })),
        },
        address: {
          create: {
            recipientName: params.address.recipientName,
            mobileNumber: params.address.mobileNumber,
            line1: params.address.line1,
            line2: params.address.line2 ?? null,
            landmark: params.address.landmark ?? null,
            city: params.address.city,
            state: params.address.state,
            pincode: params.address.pincode,
            country: params.address.country ?? "India",
          },
        },
        statusHistory: {
          create: {
            previousStatus: null,
            newStatus: isCodAutoConfirm ? "CONFIRMED" : "PENDING",
            note: `Order created via ${params.source}`,
            changedById: params.adminUserId ?? null,
          },
        },
      },
      include: { items: true, address: true },
    });

    // Atomically lock & reserve inventory and flash sale caps
    await reserveStockTx(tx, {
      orderId: order.id,
      locationId,
      expiresAt: reservationExpiresAt,
      lines: computedItems.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        flashSaleItemId: i.flashSaleItemId,
        quantity: i.quantity,
        trackInventory: i.trackInventory,
      })),
    });

    if (isCodAutoConfirm) {
      await convertOrderReservationsToSaleTx(tx, order.id);
    }

    if (params.deliveryType === "LOCAL") {
      await tx.localDelivery.create({
        data: {
          orderId: order.id,
          deliveryFee: shippingCharge,
          codAmount: params.paymentMethod === "COD" ? grandTotal : 0,
        },
      });
    }

    if (couponId) {
      await tx.coupon.update({
        where: { id: couponId },
        data: { usedCount: { increment: 1 } },
      });
      await tx.couponRedemption.create({
        data: {
          couponId,
          customerId: customer.id,
          orderId: order.id,
          discountAmount: couponDiscount,
        },
      });
    }

    if (params.whatsappEnquiryId) {
      await tx.whatsAppEnquiry.update({
        where: { id: params.whatsappEnquiryId },
        data: { status: "CONVERTED", convertedOrderId: order.id },
      });
    }

    if (params.clearCart) {
      const cart = await tx.cart.findUnique({ where: { customerId: customer.id } });
      if (cart) {
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        await tx.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
      }
    }

    return order;
  });

  // External payment gateway call happens OUTSIDE DB transaction (short-txn rule)
  let paymentOrder = null;
  let paymentRecord;

  if (params.paymentMethod === "RAZORPAY" || params.paymentMethod === "RAZORPAY_UPI") {
    paymentOrder = await createPaymentOrder({
      receipt: createdOrder.orderNumber,
      amountInr: grandTotal,
      notes: { orderId: createdOrder.id, orderNumber: createdOrder.orderNumber },
    });
    paymentRecord = await prisma.payment.create({
      data: {
        orderId: createdOrder.id,
        customerId: customer.id,
        provider: paymentOrder.provider,
        method: params.paymentMethod,
        status: "PENDING",
        amount: grandTotal,
        providerOrderId: paymentOrder.providerOrderId,
      },
    });
  } else if (params.paymentMethod === "MANUAL_UPI") {
    paymentRecord = await prisma.payment.create({
      data: {
        orderId: createdOrder.id,
        customerId: customer.id,
        provider: "manual_upi",
        method: "MANUAL_UPI",
        status: "AWAITING_VERIFICATION",
        amount: grandTotal,
        manualReferenceUtr: params.manualReferenceUtr || null,
      },
    });
  } else {
    paymentRecord = await prisma.payment.create({
      data: {
        orderId: createdOrder.id,
        customerId: customer.id,
        provider: "cod",
        method: "COD",
        status: "PENDING",
        amount: grandTotal,
      },
    });
  }

  await dispatchCustomerNotification({
    customer,
    eventCode: "ORDER_PLACED",
    subject: `Order Confirmed – ${createdOrder.orderNumber}`,
    body: `Thank you ${customer.fullName}! Your Chirala Accessories order ${createdOrder.orderNumber} for ₹${grandTotal} has been placed (${params.paymentMethod}).`,
    templateName: "order_confirmation",
    templateParams: [customer.fullName, createdOrder.orderNumber, String(grandTotal)],
  });

  // Notify Admin WhatsApp when a customer places an order from the website
  const businessDigits = env.NEXT_PUBLIC_BUSINESS_WHATSAPP_NUMBER.replace(/\D/g, "");
  const itemsSummary = createdOrder.items
    .map(
      (i) =>
        `• ${i.productNameSnapshot}${i.variantLabelSnapshot ? ` (${i.variantLabelSnapshot})` : ""} [${i.productCodeSnapshot}] × ${i.quantity} = ₹${Number(i.lineTotal)}`
    )
    .join("\n");
  const addr = createdOrder.address;
  const adminAlertBody = [
    `🛍️ New Website Order: ${createdOrder.orderNumber}`,
    `Customer: ${customer.fullName}`,
    `Phone: ${addr?.mobileNumber || customer.mobileNumber || "N/A"}`,
    ...(customer.email ? [`Email: ${customer.email}`] : []),
    "",
    "Items:",
    itemsSummary,
    "",
    `Total: ₹${grandTotal} (${params.paymentMethod} • ${createdOrder.paymentStatus})`,
    `Delivery: ${params.deliveryType}`,
    ...(addr
      ? [
          `Address: ${addr.recipientName}, ${addr.line1}${addr.line2 ? `, ${addr.line2}` : ""}${addr.landmark ? ` (Near ${addr.landmark})` : ""}, ${addr.city}, ${addr.state} - ${addr.pincode}`,
        ]
      : []),
    ...(params.customerNotes ? [`Note: ${params.customerNotes}`] : []),
  ].join("\n");

  const adminWhatsAppUrl = `https://wa.me/${businessDigits}?text=${encodeURIComponent(adminAlertBody)}`;

  if (params.source === "WEBSITE" && businessDigits) {
    await dispatchNotification({
      customerId: null,
      eventCode: "ADMIN_NEW_ORDER",
      channel: "WHATSAPP",
      recipient: businessDigits,
      body: adminAlertBody,
      templateName: "admin_new_order",
      templateParams: [
        createdOrder.orderNumber,
        customer.fullName,
        String(grandTotal),
      ],
      metadata: { orderId: createdOrder.id, orderNumber: createdOrder.orderNumber },
    });
  }

  return {
    order: createdOrder,
    payment: paymentRecord,
    paymentOrder,
    shippingQuote,
    adminWhatsAppUrl,
  };
}

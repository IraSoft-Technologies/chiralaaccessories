import type { PriceType } from "@prisma/client";
import { discountPercent, roundMoney } from "@/lib/utils";

export interface PricingProductInput {
  mrp: number;
  regularPrice: number;
  memberPrice: number;
}

export interface ActiveMembershipContext {
  id: string;
  discountMode: "PRODUCT_MEMBER_PRICE" | "PERCENTAGE_OFF_REGULAR" | "FLAT_OFF_REGULAR" | string;
  discountValue: number;
}

export interface ActiveFlashSaleItemContext {
  id: string;
  flashSaleId: string;
  flashSaleName: string;
  flashPrice: number;
  memberFlashPrice: number | null;
  maxQuantity: number;
  reservedQuantity: number;
  soldQuantity: number;
  perCustomerLimit: number | null;
  stackWithMember: boolean;
  membersOnly: boolean;
  startAt: Date;
  endAt: Date;
}

export interface EffectivePriceResult {
  mrp: number;
  regularPrice: number;
  /** Displayed member price so regular visitors always see member benefit */
  displayMemberPrice: number;
  /** Eligible flash price if an active campaign has stock remaining */
  flashPrice: number | null;
  flashSaleItemId: string | null;
  flashSaleName: string | null;
  flashSaleEndAt: Date | null;
  flashRemainingQty: number | null;
  /** The exact unit price the current customer will pay */
  finalPrice: number;
  priceType: PriceType;
  savingsVsMrp: number;
  discountPctVsMrp: number;
  additionalMemberSavings: number;
  isMemberApplied: boolean;
  isFlashApplied: boolean;
}

export function computeMemberPrice(
  product: PricingProductInput,
  membership: ActiveMembershipContext | null
): number {
  const baseMember = Math.min(product.regularPrice, product.memberPrice);
  if (!membership) return roundMoney(baseMember);

  if (membership.discountMode === "PERCENTAGE_OFF_REGULAR") {
    const pct = Math.max(0, Math.min(100, membership.discountValue));
    const computed = product.regularPrice * (1 - pct / 100);
    return roundMoney(Math.max(0, Math.min(baseMember, computed)));
  }

  if (membership.discountMode === "FLAT_OFF_REGULAR") {
    const computed = product.regularPrice - Math.max(0, membership.discountValue);
    return roundMoney(Math.max(0, Math.min(baseMember, computed)));
  }

  return roundMoney(baseMember);
}

/**
 * Pure server-side pricing engine.
 * Rule order:
 * 1. Check active flash sale with available quantity (startAt <= now < endAt).
 * 2. Compute eligible customer member price (if active membership exists).
 * 3. Default non-stackable rule: pick the best single eligible discount so
 *    unintended excessive discounting cannot occur.
 * 4. If stackWithMember is enabled on the campaign, allow memberFlashPrice or
 *    additional member delta on top of flash price (floored at 1 INR).
 */
export function calculateEffectivePrice(params: {
  product: PricingProductInput;
  membership: ActiveMembershipContext | null;
  flashSaleItem: ActiveFlashSaleItemContext | null;
  now?: Date;
}): EffectivePriceResult {
  const now = params.now ?? new Date();
  const mrp = roundMoney(params.product.mrp);
  const regularPrice = roundMoney(params.product.regularPrice);
  const displayMemberPrice = computeMemberPrice(params.product, params.membership);
  const isMember = Boolean(params.membership);

  const flash = params.flashSaleItem;
  const flashRemainingQty = flash
    ? Math.max(0, flash.maxQuantity - flash.reservedQuantity - flash.soldQuantity)
    : null;

  const isFlashEligible = Boolean(
    flash &&
      flash.startAt <= now &&
      flash.endAt > now &&
      (flashRemainingQty ?? 0) > 0 &&
      (!flash.membersOnly || isMember)
  );

  let effectiveFlashPrice: number | null = null;
  if (isFlashEligible && flash) {
    if (isMember && flash.memberFlashPrice !== null && flash.memberFlashPrice > 0) {
      effectiveFlashPrice = roundMoney(flash.memberFlashPrice);
    } else if (isMember && flash.stackWithMember) {
      const memberDelta = Math.max(0, regularPrice - displayMemberPrice);
      effectiveFlashPrice = roundMoney(Math.max(1, flash.flashPrice - memberDelta));
    } else {
      effectiveFlashPrice = roundMoney(flash.flashPrice);
    }
  }

  // Pick best eligible price (non-stackable best single discount by default)
  let finalPrice = regularPrice;
  let priceType: PriceType = "REGULAR";
  let isMemberApplied = false;
  let isFlashApplied = false;

  if (isMember && displayMemberPrice < finalPrice) {
    finalPrice = displayMemberPrice;
    priceType = "MEMBER";
    isMemberApplied = true;
  }

  if (effectiveFlashPrice !== null && effectiveFlashPrice <= finalPrice) {
    finalPrice = effectiveFlashPrice;
    priceType = "FLASH_SALE";
    isFlashApplied = true;
    isMemberApplied = Boolean(
      isMember &&
        flash &&
        ((flash.memberFlashPrice !== null && flash.memberFlashPrice < flash.flashPrice) ||
          flash.stackWithMember)
    );
  }

  const savingsVsMrp = roundMoney(Math.max(0, mrp - finalPrice));
  const discountPctVsMrp = discountPercent(mrp, finalPrice);
  const additionalMemberSavings = roundMoney(
    Math.max(0, regularPrice - displayMemberPrice)
  );

  return {
    mrp,
    regularPrice,
    displayMemberPrice,
    flashPrice: isFlashEligible ? effectiveFlashPrice : null,
    flashSaleItemId: isFlashEligible && flash ? flash.id : null,
    flashSaleName: isFlashEligible && flash ? flash.flashSaleName : null,
    flashSaleEndAt: isFlashEligible && flash ? flash.endAt : null,
    flashRemainingQty: isFlashEligible ? flashRemainingQty : null,
    finalPrice,
    priceType,
    savingsVsMrp,
    discountPctVsMrp,
    additionalMemberSavings,
    isMemberApplied,
    isFlashApplied,
  };
}

export function calculateCouponDiscount(params: {
  subtotal: number;
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number | null;
  membersOnly: boolean;
  isMember: boolean;
}): { eligible: boolean; discount: number; reason?: string } {
  if (params.membersOnly && !params.isMember) {
    return {
      eligible: false,
      discount: 0,
      reason: "This coupon is exclusive to active members.",
    };
  }
  if (params.subtotal < params.minOrderAmount) {
    return {
      eligible: false,
      discount: 0,
      reason: `Minimum order value of ₹${params.minOrderAmount} is required.`,
    };
  }

  let discount =
    params.discountType === "PERCENTAGE"
      ? (params.subtotal * params.discountValue) / 100
      : params.discountValue;

  if (
    params.maxDiscountAmount !== null &&
    params.maxDiscountAmount !== undefined &&
    params.maxDiscountAmount > 0
  ) {
    discount = Math.min(discount, params.maxDiscountAmount);
  }

  discount = roundMoney(Math.max(0, Math.min(discount, params.subtotal)));
  return { eligible: true, discount };
}

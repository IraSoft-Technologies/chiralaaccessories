import { describe, expect, it } from "vitest";
import {
  calculateCouponDiscount,
  calculateEffectivePrice,
  type ActiveFlashSaleItemContext,
} from "../src/services/pricing.service";

const SAMPLE_PRODUCT = {
  mrp: 1299,
  regularPrice: 999,
  memberPrice: 799,
};

function makeFlash(overrides: Partial<ActiveFlashSaleItemContext> = {}): ActiveFlashSaleItemContext {
  const now = Date.now();
  return {
    id: "flash-1",
    flashSaleId: "fs-1",
    flashSaleName: "Today's Drop",
    flashPrice: 749,
    memberFlashPrice: null,
    maxQuantity: 10,
    reservedQuantity: 2,
    soldQuantity: 3,
    perCustomerLimit: 2,
    stackWithMember: false,
    membersOnly: false,
    startAt: new Date(now - 3600_000),
    endAt: new Date(now + 3600_000),
    ...overrides,
  };
}

describe("Pricing Engine", () => {
  it("charges regular price to non-members while still displaying member price", () => {
    const res = calculateEffectivePrice({
      product: SAMPLE_PRODUCT,
      membership: null,
      flashSaleItem: null,
    });
    expect(res.finalPrice).toBe(999);
    expect(res.priceType).toBe("REGULAR");
    expect(res.displayMemberPrice).toBe(799);
    expect(res.additionalMemberSavings).toBe(200);
    expect(res.isMemberApplied).toBe(false);
  });

  it("applies member price automatically for active paid members", () => {
    const res = calculateEffectivePrice({
      product: SAMPLE_PRODUCT,
      membership: { id: "m-1", discountMode: "PRODUCT_MEMBER_PRICE", discountValue: 0 },
      flashSaleItem: null,
    });
    expect(res.finalPrice).toBe(799);
    expect(res.priceType).toBe("MEMBER");
    expect(res.isMemberApplied).toBe(true);
    expect(res.savingsVsMrp).toBe(500);
  });

  it("supports percentage and flat member discount modes", () => {
    const pct = calculateEffectivePrice({
      product: SAMPLE_PRODUCT,
      membership: { id: "m-2", discountMode: "PERCENTAGE_OFF_REGULAR", discountValue: 30 },
      flashSaleItem: null,
    });
    expect(pct.finalPrice).toBe(699.3);

    const flat = calculateEffectivePrice({
      product: SAMPLE_PRODUCT,
      membership: { id: "m-3", discountMode: "FLAT_OFF_REGULAR", discountValue: 250 },
      flashSaleItem: null,
    });
    expect(flat.finalPrice).toBe(749);
  });

  it("applies active flash sale and ignores expired or sold-out campaigns", () => {
    const active = calculateEffectivePrice({
      product: SAMPLE_PRODUCT,
      membership: null,
      flashSaleItem: makeFlash(),
    });
    expect(active.finalPrice).toBe(749);
    expect(active.priceType).toBe("FLASH_SALE");
    expect(active.flashRemainingQty).toBe(5);

    const expired = calculateEffectivePrice({
      product: SAMPLE_PRODUCT,
      membership: null,
      flashSaleItem: makeFlash({ endAt: new Date(Date.now() - 1000) }),
    });
    expect(expired.finalPrice).toBe(999);
    expect(expired.flashSaleItemId).toBeNull();

    const soldOut = calculateEffectivePrice({
      product: SAMPLE_PRODUCT,
      membership: null,
      flashSaleItem: makeFlash({ maxQuantity: 5, reservedQuantity: 2, soldQuantity: 3 }),
    });
    expect(soldOut.finalPrice).toBe(999);
    expect(soldOut.flashSaleItemId).toBeNull();
  });

  it("defaults to non-stackable best single discount when flash & member both apply", () => {
    const res = calculateEffectivePrice({
      product: SAMPLE_PRODUCT,
      membership: { id: "m-1", discountMode: "PRODUCT_MEMBER_PRICE", discountValue: 0 },
      flashSaleItem: makeFlash({ flashPrice: 850, stackWithMember: false }),
    });
    // Member price (799) beats flash price (850) — no double stacking
    expect(res.finalPrice).toBe(799);
    expect(res.priceType).toBe("MEMBER");
  });

  it("allows stacking only when explicitly enabled on flash sale campaign", () => {
    const res = calculateEffectivePrice({
      product: SAMPLE_PRODUCT,
      membership: { id: "m-1", discountMode: "PRODUCT_MEMBER_PRICE", discountValue: 0 },
      flashSaleItem: makeFlash({ flashPrice: 749, stackWithMember: true }),
    });
    // Member delta (999 - 799 = 200) applied to flash 749 => 549
    expect(res.finalPrice).toBe(549);
    expect(res.priceType).toBe("FLASH_SALE");
    expect(res.isMemberApplied).toBe(true);
  });

  it("blocks members-only flash sales for regular visitors", () => {
    const res = calculateEffectivePrice({
      product: SAMPLE_PRODUCT,
      membership: null,
      flashSaleItem: makeFlash({ membersOnly: true, flashPrice: 699 }),
    });
    expect(res.finalPrice).toBe(999);
    expect(res.isFlashApplied).toBe(false);
  });

  it("validates coupon eligibility, minimum spend, max cap, and members-only flag", () => {
    expect(
      calculateCouponDiscount({
        subtotal: 400,
        discountType: "FIXED_AMOUNT",
        discountValue: 50,
        minOrderAmount: 499,
        membersOnly: false,
        isMember: false,
      }).eligible
    ).toBe(false);

    expect(
      calculateCouponDiscount({
        subtotal: 1200,
        discountType: "PERCENTAGE",
        discountValue: 10,
        minOrderAmount: 999,
        maxDiscountAmount: 100,
        membersOnly: true,
        isMember: false,
      }).eligible
    ).toBe(false);

    const capped = calculateCouponDiscount({
      subtotal: 2500,
      discountType: "PERCENTAGE",
      discountValue: 10,
      minOrderAmount: 999,
      maxDiscountAmount: 200,
      membersOnly: true,
      isMember: true,
    });
    expect(capped.eligible).toBe(true);
    expect(capped.discount).toBe(200);
  });
});

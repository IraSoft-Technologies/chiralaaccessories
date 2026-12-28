import { describe, expect, it } from "vitest";
import {
  ADMIN_ROLE_CODES,
  ALL_PERMISSIONS,
  PERMISSIONS,
  ROLE_DEFINITIONS,
  ROLE_PERMISSION_MATRIX,
} from "../src/lib/constants";
import {
  SETTINGS_SECTIONS,
  formatCourierTrackingUrl,
  normalizeSafeHttpUrl,
} from "../src/lib/settings";
import { toCsv } from "../src/lib/csv";
import { calculateCouponDiscount } from "../src/services/pricing.service";
import { productSchema } from "../src/lib/validators";

describe("Enterprise Admin Panel Enhancements", () => {
  it("defines all 7 required staff roles with accurate RBAC permissions", () => {
    const requiredRoles = [
      ADMIN_ROLE_CODES.SUPER_ADMIN,
      ADMIN_ROLE_CODES.STORE_MANAGER,
      ADMIN_ROLE_CODES.INVENTORY_MANAGER,
      ADMIN_ROLE_CODES.ORDER_MANAGER,
      ADMIN_ROLE_CODES.MARKETING_MANAGER,
      ADMIN_ROLE_CODES.CUSTOMER_SUPPORT,
      ADMIN_ROLE_CODES.DELIVERY_MANAGER,
    ];
    for (const code of requiredRoles) {
      expect(ROLE_DEFINITIONS.some((r) => r.code === code)).toBe(true);
      expect((ROLE_PERMISSION_MATRIX[code] ?? []).length).toBeGreaterThan(0);
    }

    expect(ROLE_PERMISSION_MATRIX.SUPER_ADMIN).toHaveLength(ALL_PERMISSIONS.length);
    expect(ROLE_PERMISSION_MATRIX.DELIVERY_MANAGER).toContain(PERMISSIONS.COURIERS_CREATE);
    expect(ROLE_PERMISSION_MATRIX.DELIVERY_MANAGER).not.toContain(PERMISSIONS.ROLES_MANAGE);
    expect(ROLE_PERMISSION_MATRIX.MARKETING_MANAGER).toContain(PERMISSIONS.BANNERS_PUBLISH);
    expect(ROLE_PERMISSION_MATRIX.MARKETING_MANAGER).toContain(PERMISSIONS.COUPONS_CREATE);
    expect(ROLE_PERMISSION_MATRIX.CUSTOMER_SUPPORT).toContain(PERMISSIONS.CUSTOMERS_SUBSCRIPTIONS);
    expect(ROLE_PERMISSION_MATRIX.CUSTOMER_SUPPORT).not.toContain(PERMISSIONS.PRODUCTS_DELETE);
    expect(ROLE_PERMISSION_MATRIX.INVENTORY_MANAGER).toContain(PERMISSIONS.INVENTORY_MANAGE);
    expect(ROLE_PERMISSION_MATRIX.INVENTORY_MANAGER).not.toContain(PERMISSIONS.SETTINGS_EDIT);
  });

  it("includes and validates all 18 operational settings sections", () => {
    expect(SETTINGS_SECTIONS).toHaveLength(18);
    for (const section of SETTINGS_SECTIONS) {
      const parsed = section.schema.safeParse(section.defaults);
      expect(parsed.success, `Section ${section.key} defaults must pass Zod validation`).toBe(true);
    }
    const customerPolicy = SETTINGS_SECTIONS.find((s) => s.key === "customer_policy_settings")!;
    expect(customerPolicy.schema.safeParse({
      ...customerPolicy.defaults,
      autoResubscribeAllowed: true,
    }).success).toBe(false);

    const businessInfo = SETTINGS_SECTIONS.find((s) => s.key === "business_info")!;
    expect(businessInfo.schema.safeParse({
      ...businessInfo.defaults,
      developerWebsiteUrl: "https://irasoft.example",
    }).success).toBe(true);
    expect(businessInfo.schema.safeParse({
      ...businessInfo.defaults,
      developerWebsiteUrl: "javascript:alert(1)",
    }).success).toBe(false);
    expect(normalizeSafeHttpUrl("https://irasoft.example/about")).toBe("https://irasoft.example/about");
    expect(normalizeSafeHttpUrl("javascript:alert(1)")).toBe("");
    expect(normalizeSafeHttpUrl("")).toBe("");
  });

  it("builds safe courier tracking URLs from templates", () => {
    expect(
      formatCourierTrackingUrl(
        "https://www.dtdc.in/tracking/tracking_results.asp?strCnno={trackingId}",
        "D12345 67"
      )
    ).toBe("https://www.dtdc.in/tracking/tracking_results.asp?strCnno=D12345%2067");
    expect(
      formatCourierTrackingUrl("https://track.example/{awb}", "LR-9988")
    ).toBe("https://track.example/LR-9988");
    expect(formatCourierTrackingUrl("", "LR-9988")).toBeNull();
  });

  it("exports UTF-8 BOM Excel-compatible CSVs safely", () => {
    const csv = toCsv(
      [{ name: "=HYPERLINK(1)", email: "user@example.com" }],
      [
        { key: "name", header: "Name" },
        { key: "email", header: "Email" },
      ],
      true
    );
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("'=HYPERLINK");
  });

  it("validates coupon thresholds, caps, and member restrictions", () => {
    const res1 = calculateCouponDiscount({
      subtotal: 1200,
      discountType: "PERCENTAGE",
      discountValue: 15,
      minOrderAmount: 999,
      maxDiscountAmount: 150,
      membersOnly: true,
      isMember: true,
    });
    expect(res1.eligible).toBe(true);
    expect(res1.discount).toBe(150);

    const res2 = calculateCouponDiscount({
      subtotal: 1200,
      discountType: "FIXED_AMOUNT",
      discountValue: 100,
      minOrderAmount: 500,
      membersOnly: true,
      isMember: false,
    });
    expect(res2.eligible).toBe(false);
  });

  it("supports per-product COD vs Prepaid Only validation", () => {
    const base = {
      productCode: "CA-TEST-1",
      sku: "CA-TEST-1-SKU",
      categoryId: "00000000-0000-0000-0000-000000000001",
      name: "Test Product",
      description: "Sample product description",
      mrp: 999,
      regularPrice: 799,
      memberPrice: 699,
    };
    expect(productSchema.parse(base).codEligible).toBe(true);
    expect(productSchema.parse({ ...base, codEligible: false }).codEligible).toBe(false);
  });
});

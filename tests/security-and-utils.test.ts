import { describe, expect, it } from "vitest";
import {
  generateOtpCode,
  hashOtp,
  hashPassword,
  timingSafeHexEqual,
  verifyPassword,
} from "../src/lib/crypto";
import {
  buildWhatsAppOrderUrl,
  discountPercent,
  normalizeIndianMobile,
} from "../src/lib/utils";
import { toCsv } from "../src/lib/csv";
import {
  ORDER_STATUS_TRANSITIONS,
  PERMISSIONS,
  ROLE_PERMISSION_MATRIX,
} from "../src/lib/constants";
import {
  createMockPaymentSignature,
  verifyRazorpayPaymentSignature,
} from "../src/integrations/razorpay";
import { computeAvailableStock } from "../src/services/inventory.service";

describe("Security, Auth, Crypto & Utility Guarantees", () => {
  it("hashes and verifies admin passwords with scrypt safely", async () => {
    const hash = await hashPassword("ChiralaAdmin@2026!");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("ChiralaAdmin@2026!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("hashes OTP codes and compares timing-safely", () => {
    const code = generateOtpCode();
    expect(code).toMatch(/^\d{6}$/);
    const h1 = hashOtp("9876543210", code, "secret-key-test-123456");
    const h2 = hashOtp("9876543210", code, "secret-key-test-123456");
    const hWrong = hashOtp("9876543210", "000000", "secret-key-test-123456");
    expect(timingSafeHexEqual(h1, h2)).toBe(true);
    expect(timingSafeHexEqual(h1, hWrong)).toBe(false);
  });

  it("verifies mock Razorpay HMAC signatures and rejects tampered payloads", () => {
    const orderId = "order_mock_abc123";
    const paymentId = "pay_mock_xyz789";
    const validSig = createMockPaymentSignature(orderId, paymentId);
    expect(
      verifyRazorpayPaymentSignature({
        providerOrderId: orderId,
        providerPaymentId: paymentId,
        signature: validSig,
      })
    ).toBe(true);
    expect(
      verifyRazorpayPaymentSignature({
        providerOrderId: orderId,
        providerPaymentId: "pay_mock_tampered",
        signature: validSig,
      })
    ).toBe(false);
  });

  it("normalizes Indian mobile numbers and builds prefilled WhatsApp links", () => {
    expect(normalizeIndianMobile("+91 98765-43210")).toBe("9876543210");
    expect(normalizeIndianMobile("09876543210")).toBe("9876543210");
    const url = buildWhatsAppOrderUrl({
      businessNumber: "919876543210",
      productName: "Premium Handbag",
      productCode: "CA-HB-001",
      quantity: 2,
      productUrl: "https://srichiralaaccessories.in/products/premium-handbag",
    });
    expect(url.startsWith("https://wa.me/919876543210?text=")).toBe(true);
    const decoded = decodeURIComponent(url.split("text=")[1] || "");
    expect(decoded).toContain("CA-HB-001");
    expect(decoded).toContain("Quantity: 2");
  });

  it("neutralizes CSV formula injection payloads", () => {
    const csv = toCsv(
      [{ name: "=CMD|' /C calc'!A0", note: "Safe, value" }],
      [
        { key: "name", header: "Name" },
        { key: "note", header: "Note" },
      ]
    );
    expect(csv).toContain("'=CMD");
    expect(csv).toContain('"Safe, value"');
  });

  it("enforces RBAC permissions strictly per admin role", () => {
    expect(ROLE_PERMISSION_MATRIX.SUPER_ADMIN).toContain(PERMISSIONS.ADMIN_USERS_MANAGE);
    expect(ROLE_PERMISSION_MATRIX.SUPPORT_STAFF).not.toContain(PERMISSIONS.PRODUCTS_MANAGE);
    expect(ROLE_PERMISSION_MATRIX.SUPPORT_STAFF).not.toContain(PERMISSIONS.PAYMENTS_VERIFY);
    expect(ROLE_PERMISSION_MATRIX.PRODUCT_MANAGER).toContain(PERMISSIONS.FLASH_SALES_MANAGE);
  });

  it("calculates available stock and prevents invalid order transitions", () => {
    expect(computeAvailableStock(10, 4)).toBe(6);
    expect(computeAvailableStock(2, 5)).toBe(0);
    expect(discountPercent(1299, 999)).toBe(23);
    expect(ORDER_STATUS_TRANSITIONS.PENDING).toContain("CONFIRMED");
    expect(ORDER_STATUS_TRANSITIONS.REFUNDED).toHaveLength(0);
  });
});

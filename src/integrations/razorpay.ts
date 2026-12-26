import crypto from "node:crypto";
import { getEnv } from "@/lib/env";
import { hmacSha256Hex, timingSafeHexEqual } from "@/lib/crypto";

export interface RazorpayOrderResult {
  provider: "mock" | "razorpay";
  providerOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  isMock: boolean;
}

export interface RefundResult {
  provider: "mock" | "razorpay";
  providerRefundId: string;
  status: "PROCESSING" | "SUCCEEDED";
  isMock: boolean;
}

export async function createPaymentOrder(params: {
  receipt: string;
  amountInr: number;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderResult> {
  const env = getEnv();
  const amountPaise = Math.round(params.amountInr * 100);

  if (
    env.PAYMENT_PROVIDER === "razorpay" &&
    env.RAZORPAY_KEY_ID &&
    env.RAZORPAY_KEY_SECRET
  ) {
    const auth = Buffer.from(
      `${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`
    ).toString("base64");

    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: params.receipt.slice(0, 40),
        notes: params.notes ?? {},
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Razorpay order creation failed (${res.status}): ${body}`);
    }

    const data = (await res.json()) as {
      id: string;
      amount: number;
      currency: string;
    };

    return {
      provider: "razorpay",
      providerOrderId: data.id,
      amountPaise: data.amount,
      currency: data.currency,
      keyId: env.RAZORPAY_KEY_ID,
      isMock: false,
    };
  }

  // Clearly labelled development mock adapter (never claims real charge)
  const mockId = `order_mock_${crypto.randomBytes(6).toString("hex")}`;
  return {
    provider: "mock",
    providerOrderId: mockId,
    amountPaise,
    currency: "INR",
    keyId: "rzp_test_mock_disabled",
    isMock: true,
  };
}

export function verifyRazorpayPaymentSignature(params: {
  providerOrderId: string;
  providerPaymentId: string;
  signature: string;
}): boolean {
  const env = getEnv();
  if (env.PAYMENT_PROVIDER !== "razorpay" || !env.RAZORPAY_KEY_SECRET) {
    // Mock mode only accepts signatures signed with CSRF_SECRET for explicit test flows
    if (env.NODE_ENV === "production") return false;
    const expectedMock = hmacSha256Hex(
      `${params.providerOrderId}|${params.providerPaymentId}`,
      env.SESSION_SECRET
    );
    return (
      params.providerOrderId.startsWith("order_mock_") &&
      timingSafeHexEqual(expectedMock, params.signature)
    );
  }
  const expected = hmacSha256Hex(
    `${params.providerOrderId}|${params.providerPaymentId}`,
    env.RAZORPAY_KEY_SECRET
  );
  return timingSafeHexEqual(expected, params.signature);
}

export function createMockPaymentSignature(
  providerOrderId: string,
  providerPaymentId: string
): string {
  const env = getEnv();
  if (env.PAYMENT_PROVIDER === "razorpay" || env.NODE_ENV === "production") {
    throw new Error("Mock payment signing is disabled outside development.");
  }
  return hmacSha256Hex(
    `${providerOrderId}|${providerPaymentId}`,
    env.SESSION_SECRET
  );
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  if (!signatureHeader) return false;
  const env = getEnv();
  const secret =
    env.PAYMENT_PROVIDER === "razorpay"
      ? env.RAZORPAY_WEBHOOK_SECRET
      : env.NODE_ENV !== "production"
        ? env.RAZORPAY_WEBHOOK_SECRET || env.SESSION_SECRET
        : undefined;
  if (!secret) return false;
  const expected = hmacSha256Hex(rawBody, secret);
  return timingSafeHexEqual(expected, signatureHeader);
}

export async function initiateRefund(params: {
  providerPaymentId: string;
  amountInr: number;
  notes?: Record<string, string>;
}): Promise<RefundResult> {
  const env = getEnv();
  const amountPaise = Math.round(params.amountInr * 100);

  if (
    env.PAYMENT_PROVIDER === "razorpay" &&
    env.RAZORPAY_KEY_ID &&
    env.RAZORPAY_KEY_SECRET &&
    !params.providerPaymentId.startsWith("pay_mock_")
  ) {
    const auth = Buffer.from(
      `${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`
    ).toString("base64");

    const res = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(params.providerPaymentId)}/refund`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountPaise,
          notes: params.notes ?? {},
        }),
      }
    );

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Razorpay refund failed (${res.status}): ${body}`);
    }

    const data = (await res.json()) as { id: string; status: string };
    return {
      provider: "razorpay",
      providerRefundId: data.id,
      status: data.status === "processed" ? "SUCCEEDED" : "PROCESSING",
      isMock: false,
    };
  }

  return {
    provider: "mock",
    providerRefundId: `rfnd_mock_${crypto.randomBytes(6).toString("hex")}`,
    status: "SUCCEEDED",
    isMock: true,
  };
}

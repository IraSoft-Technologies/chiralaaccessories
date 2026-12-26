import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError, NotFoundError } from "@/lib/errors";
import {
  initiateRefund,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "@/integrations/razorpay";
import { convertOrderReservationsToSaleTx } from "./inventory.service";
import { dispatchNotification } from "./notification.service";

/**
 * Verifies a client-submitted Razorpay payment signature server-side, marks the
 * payment PAID idempotently, confirms the order, and converts reserved stock
 * into sold stock atomically.
 */
export async function verifyAndConfirmOrderPayment(params: {
  orderId: string;
  customerId?: string;
  providerOrderId: string;
  providerPaymentId: string;
  signature: string;
}) {
  const isValid = verifyRazorpayPaymentSignature({
    providerOrderId: params.providerOrderId,
    providerPaymentId: params.providerPaymentId,
    signature: params.signature,
  });

  if (!isValid) {
    throw new AppError(
      "Payment signature verification failed. Do not trust unverified payments.",
      400,
      "INVALID_PAYMENT_SIGNATURE"
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findFirst({
      where: {
        orderId: params.orderId,
        providerOrderId: params.providerOrderId,
      },
      include: { order: { include: { customer: true } } },
    });

    if (!payment) {
      throw new NotFoundError("Payment record for this order was not found.");
    }

    if (params.customerId && payment.customerId !== params.customerId) {
      throw new AppError("Unauthorized payment confirmation.", 403, "FORBIDDEN");
    }

    // Idempotent guard: if already PAID, return cleanly without double deducting stock
    if (payment.status === "PAID") {
      return { alreadyProcessed: true, order: payment.order, payment };
    }

    const now = new Date();
    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "PAID",
        providerPaymentId: params.providerPaymentId,
        providerSignature: params.signature,
        verifiedAt: now,
      },
    });

    const updatedOrder = await tx.order.update({
      where: { id: payment.orderId },
      data: {
        paymentStatus: "PAID",
        orderStatus:
          payment.order.orderStatus === "PENDING"
            ? "CONFIRMED"
            : payment.order.orderStatus,
      },
      include: { customer: true },
    });

    await convertOrderReservationsToSaleTx(tx, payment.orderId);

    if (payment.order.orderStatus === "PENDING") {
      await tx.orderStatusHistory.create({
        data: {
          orderId: payment.orderId,
          previousStatus: "PENDING",
          newStatus: "CONFIRMED",
          note: `Online payment verified (${params.providerPaymentId}).`,
        },
      });
    }

    return { alreadyProcessed: false, order: updatedOrder, payment: updatedPayment };
  });

  if (!result.alreadyProcessed) {
    await dispatchNotification({
      customerId: result.order.customerId,
      eventCode: "PAYMENT_CONFIRMED",
      channel: "WHATSAPP",
      recipient: result.order.customer.mobileNumber,
      body: `Payment received for order ${result.order.orderNumber} (₹${Number(result.order.grandTotal)}). Your order is confirmed and being prepared!`,
      templateName: "payment_confirmation",
      templateParams: [result.order.orderNumber, String(result.order.grandTotal)],
    });
  }

  return result;
}

/**
 * Idempotent Razorpay webhook processor.
 * Stores unique (provider, externalEventId) so receiving the same webhook twice
 * NEVER creates duplicate payments or double-deducts stock.
 */
export async function processRazorpayWebhook(params: {
  rawBody: string;
  signatureHeader: string | null;
  eventIdHeader: string | null;
}) {
  const signatureValid = verifyRazorpayWebhookSignature(
    params.rawBody,
    params.signatureHeader
  );

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(params.rawBody) as Record<string, unknown>;
  } catch {
    throw new AppError("Invalid JSON webhook body", 400, "INVALID_WEBHOOK_PAYLOAD");
  }

  const eventType = String(payload.event || "unknown");
  const entity = (
    (payload.payload as { payment?: { entity?: Record<string, unknown> } } | undefined)
      ?.payment?.entity ?? {}
  );
  const externalEventId =
    params.eventIdHeader ||
    `${eventType}:${String(entity.id || "")}:${String(payload.created_at || "")}`;

  // Record webhook atomically; reject duplicates idempotently
  const existing = await prisma.paymentWebhook.findUnique({
    where: {
      provider_externalEventId: {
        provider: "razorpay",
        externalEventId,
      },
    },
  });

  if (existing?.processed) {
    return { duplicate: true, processed: true, webhookId: existing.id };
  }

  const webhook =
    existing ??
    (await prisma.paymentWebhook.create({
      data: {
        provider: "razorpay",
        externalEventId,
        eventType,
        signatureValid,
        processed: false,
        payload: payload as Prisma.InputJsonValue,
      },
    }));

  if (!signatureValid) {
    await prisma.paymentWebhook.update({
      where: { id: webhook.id },
      data: { processingError: "Invalid webhook HMAC signature" },
    });
    throw new AppError("Invalid webhook signature", 401, "INVALID_SIGNATURE");
  }

  try {
    const providerOrderId = entity.order_id ? String(entity.order_id) : null;
    const providerPaymentId = entity.id ? String(entity.id) : null;

    if (
      (eventType === "payment.captured" || eventType === "order.paid") &&
      providerOrderId &&
      providerPaymentId
    ) {
      await prisma.$transaction(async (tx) => {
        const payment = await tx.payment.findFirst({
          where: { providerOrderId },
          include: { order: true },
        });
        if (payment && payment.status !== "PAID") {
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: "PAID",
              providerPaymentId,
              verifiedAt: new Date(),
              rawPayload: payload as Prisma.InputJsonValue,
            },
          });
          await tx.order.update({
            where: { id: payment.orderId },
            data: {
              paymentStatus: "PAID",
              orderStatus:
                payment.order.orderStatus === "PENDING"
                  ? "CONFIRMED"
                  : payment.order.orderStatus,
            },
          });
          await convertOrderReservationsToSaleTx(tx, payment.orderId);
        }

        await tx.paymentWebhook.update({
          where: { id: webhook.id },
          data: { processed: true, processedAt: new Date() },
        });
      });
    } else {
      await prisma.paymentWebhook.update({
        where: { id: webhook.id },
        data: { processed: true, processedAt: new Date() },
      });
    }

    return { duplicate: false, processed: true, webhookId: webhook.id };
  } catch (err) {
    await prisma.paymentWebhook.update({
      where: { id: webhook.id },
      data: {
        processingError: err instanceof Error ? err.message.slice(0, 1000) : "Unknown error",
      },
    });
    throw err;
  }
}

export async function verifyManualUpiPaymentAdmin(params: {
  paymentId: string;
  approved: boolean;
  note: string;
  adminUserId: string;
}) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: params.paymentId },
      include: { order: { include: { customer: true } } },
    });
    if (!payment) throw new NotFoundError("Payment not found");

    if (params.approved) {
      if (payment.status === "PAID") return payment;
      const updated = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "PAID",
          verifiedAt: new Date(),
          verifiedById: params.adminUserId,
        },
      });
      await tx.order.update({
        where: { id: payment.orderId },
        data: {
          paymentStatus: "PAID",
          orderStatus:
            payment.order.orderStatus === "PENDING"
              ? "CONFIRMED"
              : payment.order.orderStatus,
        },
      });
      await convertOrderReservationsToSaleTx(tx, payment.orderId);
      await tx.orderStatusHistory.create({
        data: {
          orderId: payment.orderId,
          previousStatus: payment.order.orderStatus,
          newStatus: "CONFIRMED",
          note: `Manual UPI verified by admin: ${params.note}`,
          changedById: params.adminUserId,
        },
      });
      return updated;
    }

    const rejected = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "FAILED",
        failureReason: params.note,
        verifiedById: params.adminUserId,
      },
    });
    await tx.order.update({
      where: { id: payment.orderId },
      data: {
        paymentStatus: "FAILED",
        orderStatus: "PAYMENT_FAILED",
      },
    });
    return rejected;
  });
}

export async function createOrderRefundAdmin(params: {
  orderId: string;
  amount: number;
  reason: string;
  adminUserId: string;
}) {
  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: {
      payments: { where: { status: { in: ["PAID", "PARTIALLY_REFUNDED"] } } },
      refunds: { where: { status: { in: ["PENDING", "PROCESSING", "SUCCEEDED"] } } },
    },
  });
  if (!order) throw new NotFoundError("Order not found");
  const paidPayment = order.payments[0];
  if (!paidPayment) {
    throw new AppError("No paid payment found to refund.", 400, "NO_PAID_PAYMENT");
  }

  const alreadyRefunded = order.refunds.reduce((acc, r) => acc + Number(r.amount), 0);
  const maxRefundable = Number(paidPayment.amount) - alreadyRefunded;
  if (params.amount <= 0 || params.amount > maxRefundable) {
    throw new AppError(
      `Refund amount must be between ₹1 and ₹${maxRefundable}.`,
      400,
      "INVALID_REFUND_AMOUNT"
    );
  }

  const providerResult = paidPayment.providerPaymentId
    ? await initiateRefund({
        providerPaymentId: paidPayment.providerPaymentId,
        amountInr: params.amount,
        notes: { orderNumber: order.orderNumber, reason: params.reason },
      })
    : {
        provider: "mock" as const,
        providerRefundId: `manual_rfnd_${Date.now()}`,
        status: "SUCCEEDED" as const,
        isMock: true,
      };

  return prisma.$transaction(async (tx) => {
    const refund = await tx.refund.create({
      data: {
        orderId: order.id,
        paymentId: paidPayment.id,
        amount: params.amount,
        reason: params.reason,
        status: providerResult.status,
        providerRefundId: providerResult.providerRefundId,
        processedAt: providerResult.status === "SUCCEEDED" ? new Date() : null,
        processedById: params.adminUserId,
      },
    });

    const isFullRefund = alreadyRefunded + params.amount >= Number(paidPayment.amount);
    await tx.payment.update({
      where: { id: paidPayment.id },
      data: {
        status: isFullRefund ? "REFUNDED" : "PARTIALLY_REFUNDED",
      },
    });
    await tx.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: isFullRefund ? "REFUNDED" : "PARTIALLY_REFUNDED",
        orderStatus: isFullRefund ? "REFUNDED" : order.orderStatus,
      },
    });

    return refund;
  });
}

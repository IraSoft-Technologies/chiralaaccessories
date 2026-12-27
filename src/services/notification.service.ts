import type { NotificationChannel, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getEnv } from "@/lib/env";
import { sendWhatsAppMessage } from "@/integrations/whatsapp";
import { sendEmailMessage } from "@/integrations/email";

export async function dispatchNotification(params: {
  customerId?: string | null;
  eventCode: string;
  channel: NotificationChannel;
  recipient: string;
  subject?: string;
  body: string;
  templateName?: string;
  templateParams?: string[];
  isPromotional?: boolean;
  metadata?: Record<string, unknown>;
}) {
  // Check customer consent before sending promotional messages
  if (params.isPromotional && params.customerId) {
    const customer = await prisma.customer.findUnique({
      where: { id: params.customerId },
      select: { marketingOptIn: true },
    });
    const pref = await prisma.notificationPreference.findUnique({
      where: {
        customerId_channel: {
          customerId: params.customerId,
          channel: params.channel,
        },
      },
    });
    const consented = pref ? pref.promotions : Boolean(customer?.marketingOptIn);
    if (!consented) {
      return prisma.notification.create({
        data: {
          customerId: params.customerId,
          eventCode: params.eventCode,
          channel: params.channel,
          recipient: params.recipient,
          subject: params.subject ?? null,
          body: params.body,
          status: "SKIPPED",
          provider: "consent_guard",
          errorMessage: "Customer has not opted in to promotional messages.",
          metadata: params.metadata as Prisma.InputJsonValue | undefined,
        },
      });
    }
  }

  let status: "SENT" | "FAILED" = "SENT";
  let provider = "in_app";
  let externalMsgId: string | null = null;
  let errorMessage: string | null = null;

  try {
    if (params.channel === "WHATSAPP") {
      const res = await sendWhatsAppMessage({
        toPhone: params.recipient,
        bodyText: params.body,
        templateName: params.templateName,
        templateParams: params.templateParams,
      });
      provider = res.provider;
      externalMsgId = res.providerMessageId || null;
      status = res.status;
      errorMessage = res.error ?? null;

      await prisma.whatsAppMessage.create({
        data: {
          customerId: params.customerId ?? null,
          phoneNumber: params.recipient,
          direction: "OUTBOUND",
          templateName: params.templateName ?? null,
          messageBody: params.body,
          providerMsgId: externalMsgId || undefined,
          deliveryStatus: status,
          metadata: params.metadata as Prisma.InputJsonValue | undefined,
        },
      });
    } else if (params.channel === "EMAIL") {
      const res = await sendEmailMessage({
        to: params.recipient,
        subject: params.subject || "Chirala Accessories Update",
        bodyText: params.body,
      });
      provider = res.provider;
      externalMsgId = res.externalId;
      status = res.sent ? "SENT" : "FAILED";
    }
  } catch (err) {
    status = "FAILED";
    errorMessage = err instanceof Error ? err.message.slice(0, 400) : "Send error";
  }

  return prisma.notification.create({
    data: {
      customerId: params.customerId ?? null,
      eventCode: params.eventCode,
      channel: params.channel,
      recipient: params.recipient,
      subject: params.subject ?? null,
      body: params.body,
      status,
      provider,
      externalMsgId,
      errorMessage,
      sentAt: status === "SENT" ? new Date() : null,
      metadata: params.metadata as Prisma.InputJsonValue | undefined,
    },
  });
}

export async function dispatchCustomerNotification(params: {
  customer: { id: string; mobileNumber: string | null; email: string | null };
  eventCode: string;
  subject: string;
  body: string;
  templateName?: string;
  templateParams?: string[];
  isPromotional?: boolean;
  metadata?: Record<string, unknown>;
}) {
  const env = getEnv();
  const useEmail =
    Boolean(params.customer.email) &&
    (!params.customer.mobileNumber ||
      (env.WHATSAPP_PROVIDER !== "meta_cloud" && env.EMAIL_PROVIDER === "smtp"));

  if (useEmail && params.customer.email) {
    return dispatchNotification({
      customerId: params.customer.id,
      eventCode: params.eventCode,
      channel: "EMAIL",
      recipient: params.customer.email,
      subject: params.subject,
      body: params.body,
      isPromotional: params.isPromotional,
      metadata: params.metadata,
    });
  }

  if (params.customer.mobileNumber) {
    return dispatchNotification({
      customerId: params.customer.id,
      eventCode: params.eventCode,
      channel: "WHATSAPP",
      recipient: params.customer.mobileNumber,
      subject: params.subject,
      body: params.body,
      templateName: params.templateName,
      templateParams: params.templateParams,
      isPromotional: params.isPromotional,
      metadata: params.metadata,
    });
  }

  return null;
}

import crypto from "node:crypto";
import { getEnv } from "@/lib/env";
import { hmacSha256Hex, timingSafeHexEqual } from "@/lib/crypto";
import { normalizeIndianMobile } from "@/lib/utils";

export interface WhatsAppSendResult {
  provider: "mock" | "meta_cloud";
  providerMessageId: string;
  status: "SENT" | "FAILED";
  error?: string;
  isMock: boolean;
}

/**
 * Official Meta WhatsApp Business Cloud API adapter for 1:1 messages
 * and approved templates. Does NOT automate WhatsApp groups.
 */
export async function sendWhatsAppMessage(params: {
  toPhone: string;
  bodyText: string;
  templateName?: string;
  templateLanguage?: string;
  templateParams?: string[];
}): Promise<WhatsAppSendResult> {
  const env = getEnv();
  const normalized = normalizeIndianMobile(params.toPhone);
  const e164 = normalized.length === 10 ? `91${normalized}` : params.toPhone.replace(/\D/g, "");

  if (
    env.WHATSAPP_PROVIDER === "meta_cloud" &&
    env.WHATSAPP_PHONE_NUMBER_ID &&
    env.WHATSAPP_ACCESS_TOKEN
  ) {
    const endpoint = `https://graph.facebook.com/${env.WHATSAPP_CLOUD_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

    const payload = params.templateName
      ? {
          messaging_product: "whatsapp",
          to: e164,
          type: "template",
          template: {
            name: params.templateName,
            language: { code: params.templateLanguage || "en" },
            components: params.templateParams?.length
              ? [
                  {
                    type: "body",
                    parameters: params.templateParams.map((text) => ({
                      type: "text",
                      text,
                    })),
                  },
                ]
              : undefined,
          },
        }
      : {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: e164,
          type: "text",
          text: { preview_url: true, body: params.bodyText },
        };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errorText = await res.text();
      return {
        provider: "meta_cloud",
        providerMessageId: "",
        status: "FAILED",
        error: `Meta Cloud API (${res.status}): ${errorText.slice(0, 250)}`,
        isMock: false,
      };
    }

    const data = (await res.json()) as {
      messages?: { id: string }[];
    };

    return {
      provider: "meta_cloud",
      providerMessageId: data.messages?.[0]?.id || `wamid.${crypto.randomUUID()}`,
      status: "SENT",
      isMock: false,
    };
  }

  // Clearly labelled dev mock adapter
  console.info(
    `[MOCK WHATSAPP] -> +${e164}${params.templateName ? ` [${params.templateName}]` : ""}: ${params.bodyText}`
  );
  return {
    provider: "mock",
    providerMessageId: `wamid_mock_${crypto.randomBytes(6).toString("hex")}`,
    status: "SENT",
    isMock: true,
  };
}

export function verifyWhatsAppWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const env = getEnv();
  if (!signatureHeader || !env.WHATSAPP_APP_SECRET) return false;
  const provided = signatureHeader.replace(/^sha256=/, "");
  const expected = hmacSha256Hex(rawBody, env.WHATSAPP_APP_SECRET);
  return timingSafeHexEqual(expected, provided);
}

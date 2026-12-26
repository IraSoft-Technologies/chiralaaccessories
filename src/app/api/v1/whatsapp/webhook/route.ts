import { prisma } from "@/lib/prisma";
import { getEnv } from "@/lib/env";
import { ok, handleApiError } from "@/lib/api-response";
import { verifyWhatsAppWebhookSignature } from "@/integrations/whatsapp";
import { AppError } from "@/lib/errors";
import type { Prisma } from "@prisma/client";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const mode = sp.get("hub.mode");
  const token = sp.get("hub.verify_token");
  const challenge = sp.get("hub.challenge");
  const env = getEnv();

  if (
    mode === "subscribe" &&
    token &&
    env.WHATSAPP_WEBHOOK_VERIFY_TOKEN &&
    token === env.WHATSAPP_WEBHOOK_VERIFY_TOKEN
  ) {
    return new Response(challenge || "", { status: 200 });
  }
  return new Response("Verification failed", { status: 403 });
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const env = getEnv();
    if (env.WHATSAPP_PROVIDER === "meta_cloud") {
      const sig = req.headers.get("x-hub-signature-256");
      if (!verifyWhatsAppWebhookSignature(rawBody, sig)) {
        throw new AppError("Invalid Meta webhook signature", 401, "INVALID_SIGNATURE");
      }
    }

    const payload = JSON.parse(rawBody) as {
      entry?: {
        changes?: {
          value?: {
            messages?: {
              id: string;
              from: string;
              text?: { body: string };
            }[];
          };
        }[];
      }[];
    };

    const messages =
      payload.entry?.flatMap((e) =>
        (e.changes ?? []).flatMap((c) => c.value?.messages ?? [])
      ) ?? [];

    let logged = 0;
    for (const msg of messages) {
      await prisma.whatsAppMessage.upsert({
        where: { providerMsgId: msg.id },
        update: {},
        create: {
          phoneNumber: msg.from,
          direction: "INBOUND",
          messageBody: msg.text?.body || "[Non-text message]",
          providerMsgId: msg.id,
          deliveryStatus: "RECEIVED",
          metadata: payload as unknown as Prisma.InputJsonValue,
        },
      });
      logged += 1;
    }

    return ok({ received: true, logged });
  } catch (err) {
    return handleApiError(err);
  }
}

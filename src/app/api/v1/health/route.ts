import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/api-response";
import { getEnv } from "@/lib/env";

export async function GET() {
  const env = getEnv();
  let database: "connected" | "disconnected" = "disconnected";
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = "connected";
  } catch {
    database = "disconnected";
  }

  return ok({
    status: "ok",
    service: "chirala-accessories-api",
    developer: "IraSoft Technologies",
    timestamp: new Date().toISOString(),
    database,
    adapters: {
      payments: env.PAYMENT_PROVIDER,
      whatsapp: env.WHATSAPP_PROVIDER,
      sms: env.SMS_PROVIDER,
      email: env.EMAIL_PROVIDER,
      courier: env.COURIER_PROVIDER,
      storage: env.STORAGE_PROVIDER,
    },
  });
}

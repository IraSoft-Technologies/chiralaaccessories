import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { getEnv } from "@/lib/env";
import { SETTINGS_SECTIONS, SETTINGS_SECTION_MAP } from "@/lib/settings";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";

export async function GET() {
  try {
    await requireAdminAny([
      PERMISSIONS.SETTINGS_VIEW,
      PERMISSIONS.SETTINGS_EDIT,
      PERMISSIONS.SETTINGS_MANAGE,
    ]);
    const [dbSettings, templates] = await Promise.all([
      prisma.siteSetting.findMany({ orderBy: { key: "asc" } }),
      prisma.notificationTemplate.findMany({ orderBy: [{ channel: "asc" }, { eventCode: "asc" }] }),
    ]);

    const dbMap = new Map(dbSettings.map((s) => [s.key, s]));
    const sections = SETTINGS_SECTIONS.map((meta) => {
      const saved = dbMap.get(meta.key);
      return {
        key: meta.key,
        label: meta.label,
        description: meta.description,
        value: {
          ...meta.defaults,
          ...(saved && typeof saved.value === "object" && saved.value !== null
            ? (saved.value as Record<string, unknown>)
            : {}),
        },
        updatedAt: saved?.updatedAt?.toISOString() ?? null,
      };
    });

    const env = getEnv();
    // Non-secret integration status indicators only (never expose secret keys)
    const integrationsStatus = {
      paymentProvider: env.PAYMENT_PROVIDER,
      razorpayConfigured: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
      emailProvider: env.EMAIL_PROVIDER,
      smtpConfigured: Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS),
      whatsappProvider: env.WHATSAPP_PROVIDER,
      whatsappConfigured: Boolean(env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN),
      smsProvider: env.SMS_PROVIDER,
      storageProvider: env.STORAGE_PROVIDER,
      cloudinaryConfigured: Boolean(
        env.CLOUDINARY_CLOUD_NAME &&
          env.CLOUDINARY_API_KEY &&
          env.CLOUDINARY_API_SECRET &&
          !env.CLOUDINARY_CLOUD_NAME.includes("<")
      ),
      courierProvider: env.COURIER_PROVIDER,
    };

    return ok({ settings: dbSettings, sections, templates, integrationsStatus });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSettingSchema = z.object({
  key: z.string().trim().min(2).max(100),
  value: z.record(z.string(), z.unknown()),
  description: z.string().trim().max(250).optional(),
});

export async function PATCH(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.SETTINGS_EDIT,
      PERMISSIONS.SETTINGS_MANAGE,
    ]);
    const parsed = patchSettingSchema.parse(await req.json());
    const meta = SETTINGS_SECTION_MAP.get(parsed.key);
    const validatedValue = meta
      ? (meta.schema.parse(parsed.value) as Record<string, unknown>)
      : parsed.value;

    const previous = await prisma.siteSetting.findUnique({
      where: { key: parsed.key },
      select: { value: true },
    });

    const setting = await prisma.siteSetting.upsert({
      where: { key: parsed.key },
      update: {
        value: validatedValue as Prisma.InputJsonValue,
        description: parsed.description ?? meta?.description ?? undefined,
      },
      create: {
        key: parsed.key,
        value: validatedValue as Prisma.InputJsonValue,
        description: parsed.description ?? meta?.description ?? null,
      },
    });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "SETTING_UPDATED",
      entityType: "SiteSetting",
      entityId: parsed.key,
      summary: `Updated setting section "${meta?.label || parsed.key}"`,
      beforeJson: (previous?.value ?? null) as Prisma.InputJsonValue | undefined,
      afterJson: validatedValue as Prisma.InputJsonValue,
    });

    return ok({ setting });
  } catch (err) {
    return handleApiError(err);
  }
}

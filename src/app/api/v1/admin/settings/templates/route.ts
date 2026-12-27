import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";

const upsertTemplateSchema = z.object({
  id: z.string().uuid().optional(),
  eventCode: z.string().trim().min(2).max(80).transform((v) => v.toUpperCase()),
  channel: z.enum(["WHATSAPP", "SMS", "EMAIL", "IN_APP"]),
  language: z.string().trim().min(2).max(10).default("en"),
  subject: z.string().trim().max(180).optional().nullable(),
  body: z.string().trim().min(4).max(4000),
  externalName: z.string().trim().max(120).optional().nullable(),
  isActive: z.boolean().default(true),
});

export async function PATCH(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.SETTINGS_EDIT,
      PERMISSIONS.SETTINGS_MANAGE,
      PERMISSIONS.NOTIFICATIONS_MANAGE,
    ]);
    const parsed = upsertTemplateSchema.parse(await req.json());
    const template = parsed.id
      ? await prisma.notificationTemplate.update({
          where: { id: parsed.id },
          data: {
            subject: parsed.subject ?? null,
            body: parsed.body,
            externalName: parsed.externalName ?? null,
            isActive: parsed.isActive,
          },
        })
      : await prisma.notificationTemplate.upsert({
          where: {
            eventCode_channel_language: {
              eventCode: parsed.eventCode,
              channel: parsed.channel,
              language: parsed.language,
            },
          },
          update: {
            subject: parsed.subject ?? null,
            body: parsed.body,
            externalName: parsed.externalName ?? null,
            isActive: parsed.isActive,
          },
          create: {
            eventCode: parsed.eventCode,
            channel: parsed.channel,
            language: parsed.language,
            subject: parsed.subject ?? null,
            body: parsed.body,
            externalName: parsed.externalName ?? null,
            isActive: parsed.isActive,
          },
        });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "TEMPLATE_UPDATED",
      entityType: "NotificationTemplate",
      entityId: template.id,
      summary: `Updated ${template.channel} template ${template.eventCode}`,
    });
    return ok({ template });
  } catch (err) {
    return handleApiError(err);
  }
}

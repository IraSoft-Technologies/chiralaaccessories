import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";

export async function GET() {
  try {
    await requireAdmin(PERMISSIONS.SETTINGS_MANAGE);
    const settings = await prisma.siteSetting.findMany({ orderBy: { key: "asc" } });
    return ok({ settings });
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
    const admin = await requireAdmin(PERMISSIONS.SETTINGS_MANAGE);
    const parsed = patchSettingSchema.parse(await req.json());
    const setting = await prisma.siteSetting.upsert({
      where: { key: parsed.key },
      update: {
        value: parsed.value as Prisma.InputJsonValue,
        ...(parsed.description ? { description: parsed.description } : {}),
      },
      create: {
        key: parsed.key,
        value: parsed.value as Prisma.InputJsonValue,
        description: parsed.description ?? null,
      },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "SETTING_UPDATED",
      entityType: "SiteSetting",
      entityId: parsed.key,
      summary: `Updated site setting ${parsed.key}`,
    });
    return ok({ setting });
  } catch (err) {
    return handleApiError(err);
  }
}

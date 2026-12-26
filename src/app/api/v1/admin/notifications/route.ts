import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { dispatchNotification } from "@/services/notification.service";

export async function GET() {
  try {
    await requireAdmin(PERMISSIONS.NOTIFICATIONS_MANAGE);
    const [notifications, templates] = await Promise.all([
      prisma.notification.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
      prisma.notificationTemplate.findMany({ orderBy: { eventCode: "asc" } }),
    ]);
    return ok({ notifications, templates });
  } catch (err) {
    return handleApiError(err);
  }
}

const sendSchema = z.object({
  customerId: z.string().uuid().optional().nullable(),
  channel: z.enum(["WHATSAPP", "SMS", "EMAIL", "IN_APP"]),
  recipient: z.string().trim().min(5).max(180),
  subject: z.string().trim().max(180).optional(),
  body: z.string().trim().min(2).max(2000),
  isPromotional: z.boolean().default(false),
});

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    await requireAdmin(PERMISSIONS.NOTIFICATIONS_MANAGE);
    const parsed = sendSchema.parse(await req.json());
    const notification = await dispatchNotification({
      ...parsed,
      eventCode: parsed.isPromotional ? "PROMOTION" : "ADMIN_MESSAGE",
    });
    return created({ notification });
  } catch (err) {
    return handleApiError(err);
  }
}

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { updateMembershipStatusAdmin } from "@/services/membership.service";
import { recordAuditLog } from "@/services/audit.service";

export async function GET(req: Request) {
  try {
    await requireAdmin(PERMISSIONS.MEMBERSHIPS_MANAGE);
    const status = new URL(req.url).searchParams.get("status");
    const memberships = await prisma.membership.findMany({
      where:
        status && status !== "ALL"
          ? { status: status as "PENDING" | "ACTIVE" | "EXPIRED" | "SUSPENDED" | "CANCELLED" }
          : {},
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { id: true, fullName: true, mobileNumber: true, email: true, customerCode: true } },
        plan: { select: { id: true, name: true, code: true, validityDays: true } },
        payments: { orderBy: { createdAt: "desc" }, take: 1 },
        history: { orderBy: { createdAt: "desc" }, take: 5 },
      },
    });
    return ok({ memberships });
  } catch (err) {
    return handleApiError(err);
  }
}

const actionSchema = z.object({
  membershipId: z.string().uuid(),
  action: z.enum(["ACTIVATE", "EXTEND", "SUSPEND", "CANCEL"]),
  extendDays: z.coerce.number().int().positive().max(3650).optional(),
  reason: z.string().trim().min(3).max(300),
});

export async function PATCH(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.MEMBERSHIPS_MANAGE);
    const parsed = actionSchema.parse(await req.json());
    const membership = await updateMembershipStatusAdmin({
      ...parsed,
      adminUserId: admin.id,
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: `MEMBERSHIP_${parsed.action}`,
      entityType: "Membership",
      entityId: parsed.membershipId,
      summary: `${parsed.action} membership ${membership.membershipNumber}: ${parsed.reason}`,
    });
    return ok({ membership });
  } catch (err) {
    return handleApiError(err);
  }
}

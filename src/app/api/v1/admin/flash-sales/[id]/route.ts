import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { flashSaleSchema } from "@/lib/validators";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.FLASH_SALES_MANAGE);
    const { id } = await context.params;
    const parsed = flashSaleSchema.partial().parse(await req.json());

    const updated = await prisma.flashSale.update({
      where: { id },
      data: {
        ...(parsed.name ? { name: parsed.name } : {}),
        ...(parsed.description !== undefined ? { description: parsed.description } : {}),
        ...(parsed.startAt ? { startAt: new Date(parsed.startAt) } : {}),
        ...(parsed.endAt ? { endAt: new Date(parsed.endAt) } : {}),
        ...(parsed.status ? { status: parsed.status } : {}),
        ...(parsed.membersOnly !== undefined ? { membersOnly: parsed.membersOnly } : {}),
        ...(parsed.stackWithMember !== undefined ? { stackWithMember: parsed.stackWithMember } : {}),
      },
      include: { items: { include: { product: true } } },
    });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "FLASH_SALE_UPDATED",
      entityType: "FlashSale",
      entityId: id,
      summary: `Updated flash sale "${updated.name}" status=${updated.status}`,
    });
    return ok({ flashSale: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.FLASH_SALES_MANAGE);
    const { id } = await context.params;
    await prisma.flashSale.update({
      where: { id },
      data: { status: "DISABLED" },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "FLASH_SALE_DISABLED",
      entityType: "FlashSale",
      entityId: id,
      summary: "Disabled flash sale campaign",
    });
    return ok({ disabled: true });
  } catch (err) {
    return handleApiError(err);
  }
}

import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";
import { AppError, NotFoundError } from "@/lib/errors";
import { courierCompanySchema } from "../route";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.COURIERS_EDIT,
      PERMISSIONS.DELIVERY_MANAGE,
    ]);
    const { id } = await context.params;
    const existing = await prisma.courierCompany.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Courier company not found.");

    const parsed = courierCompanySchema.partial().parse(await req.json());
    const minD = parsed.estimatedDaysMin ?? existing.estimatedDaysMin;
    const maxD = parsed.estimatedDaysMax ?? existing.estimatedDaysMax;
    if (maxD < minD) {
      throw new AppError("Max delivery days must be >= min delivery days.");
    }

    const courier = await prisma.courierCompany.update({
      where: { id },
      data: {
        ...parsed,
        ...(parsed.email !== undefined ? { email: parsed.email || null } : {}),
        ...(parsed.contactPerson !== undefined ? { contactPerson: parsed.contactPerson || null } : {}),
        ...(parsed.phone !== undefined ? { phone: parsed.phone || null } : {}),
        ...(parsed.websiteUrl !== undefined ? { websiteUrl: parsed.websiteUrl || null } : {}),
        ...(parsed.trackingUrlTemplate !== undefined ? { trackingUrlTemplate: parsed.trackingUrlTemplate || null } : {}),
        ...(parsed.notes !== undefined ? { notes: parsed.notes || null } : {}),
      },
      include: { _count: { select: { shipments: true } } },
    });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "COURIER_UPDATED",
      entityType: "CourierCompany",
      entityId: id,
      summary: `Updated courier company ${courier.name} (active=${courier.isActive})`,
    });
    return ok({ courier });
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
    const admin = await requireAdminAny([
      PERMISSIONS.COURIERS_DELETE,
      PERMISSIONS.DELIVERY_MANAGE,
    ]);
    const { id } = await context.params;
    const existing = await prisma.courierCompany.findUnique({
      where: { id },
      include: { _count: { select: { shipments: true } } },
    });
    if (!existing) throw new NotFoundError("Courier company not found.");

    if (existing._count.shipments > 0) {
      const deactivated = await prisma.courierCompany.update({
        where: { id },
        data: { isActive: false },
      });
      await recordAuditLog({
        adminUserId: admin.id,
        action: "COURIER_DEACTIVATED",
        entityType: "CourierCompany",
        entityId: id,
        summary: `Soft-deactivated courier ${existing.name} (${existing._count.shipments} linked shipment(s))`,
      });
      return ok({ deleted: false, deactivated: true, courier: deactivated });
    }

    await prisma.courierCompany.delete({ where: { id } });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "COURIER_DELETED",
      entityType: "CourierCompany",
      entityId: id,
      summary: `Deleted courier company ${existing.name}`,
    });
    return ok({ deleted: true, deactivated: false, id });
  } catch (err) {
    return handleApiError(err);
  }
}

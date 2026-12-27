import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";

export async function GET() {
  try {
    await requireAdminAny([
      PERMISSIONS.DELIVERY_VIEW,
      PERMISSIONS.DELIVERY_MANAGE,
    ]);
    const [zones, couriers, localDeliveries, shipments] = await Promise.all([
      prisma.shippingZone.findMany({ orderBy: [{ isLocal: "desc" }, { name: "asc" }] }),
      prisma.courierCompany.findMany({
        orderBy: [{ isActive: "desc" }, { name: "asc" }],
        include: { _count: { select: { shipments: true } } },
      }),
      prisma.localDelivery.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              orderStatus: true,
              grandTotal: true,
              paymentMethod: true,
              address: true,
            },
          },
        },
        take: 100,
      }),
      prisma.shipment.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          courierCompany: { select: { id: true, name: true, code: true } },
          order: { select: { id: true, orderNumber: true, orderStatus: true, address: true } },
          events: { orderBy: { occurredAt: "desc" }, take: 5 },
        },
        take: 100,
      }),
    ]);
    return ok({ zones, couriers, localDeliveries, shipments });
  } catch (err) {
    return handleApiError(err);
  }
}

const createZoneSchema = z.object({
  code: z.string().trim().min(2).max(40).transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2).max(100),
  isLocal: z.boolean().default(false),
  pincodes: z.array(z.string().trim().regex(/^\d{6}$/)).default([]),
  baseCharge: z.coerce.number().min(0).max(10000),
  freeAboveAmount: z.coerce.number().min(0).max(1000000).optional().nullable(),
  codAvailable: z.boolean().default(true),
  codCharge: z.coerce.number().min(0).max(10000).default(0),
  estimatedDaysMin: z.coerce.number().int().min(1).max(60).default(1),
  estimatedDaysMax: z.coerce.number().int().min(1).max(90).default(5),
  isActive: z.boolean().default(true),
});

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([PERMISSIONS.DELIVERY_MANAGE]);
    const parsed = createZoneSchema.parse(await req.json());
    const zone = await prisma.shippingZone.upsert({
      where: { code: parsed.code },
      update: parsed,
      create: parsed,
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "SHIPPING_ZONE_SAVED",
      entityType: "ShippingZone",
      entityId: zone.id,
      summary: `Saved shipping zone ${zone.name} (${zone.code})`,
    });
    return created({ zone });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchLocalSchema = z.object({
  localDeliveryId: z.string().uuid(),
  status: z.enum(["PENDING", "ASSIGNED", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED", "CANCELLED"]),
  assignedStaffName: z.string().trim().max(120).optional(),
  assignedStaffPhone: z.string().trim().max(15).optional(),
  codCollected: z.boolean().optional(),
  notes: z.string().trim().max(400).optional(),
});

export async function PATCH(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([PERMISSIONS.DELIVERY_MANAGE]);
    const parsed = patchLocalSchema.parse(await req.json());
    const updated = await prisma.localDelivery.update({
      where: { id: parsed.localDeliveryId },
      data: {
        status: parsed.status,
        ...(parsed.assignedStaffName !== undefined ? { assignedStaffName: parsed.assignedStaffName || null } : {}),
        ...(parsed.assignedStaffPhone !== undefined ? { assignedStaffPhone: parsed.assignedStaffPhone || null } : {}),
        ...(parsed.codCollected !== undefined ? { codCollected: parsed.codCollected } : {}),
        ...(parsed.notes !== undefined ? { notes: parsed.notes || null } : {}),
        ...(parsed.status === "DELIVERED" ? { deliveredAt: new Date() } : {}),
      },
    });
    if (parsed.status === "DELIVERED") {
      await prisma.order.update({
        where: { id: updated.orderId },
        data: {
          orderStatus: "DELIVERED",
          ...(parsed.codCollected ? { paymentStatus: "PAID" } : {}),
        },
      });
    }
    await recordAuditLog({
      adminUserId: admin.id,
      action: "LOCAL_DELIVERY_UPDATED",
      entityType: "LocalDelivery",
      entityId: updated.id,
      summary: `Updated local delivery status to ${parsed.status}`,
    });
    return ok({ localDelivery: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

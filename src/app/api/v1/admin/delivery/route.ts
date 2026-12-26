import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";

export async function GET() {
  try {
    await requireAdmin(PERMISSIONS.DELIVERY_MANAGE);
    const [zones, localDeliveries, shipments] = await Promise.all([
      prisma.shippingZone.findMany({ orderBy: { isLocal: "desc" } }),
      prisma.localDelivery.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          order: {
            select: {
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
          order: { select: { orderNumber: true, orderStatus: true, address: true } },
          events: { orderBy: { occurredAt: "desc" }, take: 5 },
        },
        take: 100,
      }),
    ]);
    return ok({ zones, localDeliveries, shipments });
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
    await requireAdmin(PERMISSIONS.DELIVERY_MANAGE);
    const parsed = patchLocalSchema.parse(await req.json());
    const updated = await prisma.localDelivery.update({
      where: { id: parsed.localDeliveryId },
      data: {
        status: parsed.status,
        ...(parsed.assignedStaffName ? { assignedStaffName: parsed.assignedStaffName } : {}),
        ...(parsed.assignedStaffPhone ? { assignedStaffPhone: parsed.assignedStaffPhone } : {}),
        ...(parsed.codCollected !== undefined ? { codCollected: parsed.codCollected } : {}),
        ...(parsed.notes !== undefined ? { notes: parsed.notes } : {}),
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
    return ok({ localDelivery: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

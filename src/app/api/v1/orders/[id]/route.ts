import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/auth";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { AppError, NotFoundError } from "@/lib/errors";
import { releaseOrderStockTx } from "@/services/inventory.service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const customer = await requireCustomer();
    const { id } = await context.params;
    const order = await prisma.order.findFirst({
      where: {
        customerId: customer.id,
        OR: [{ id }, { orderNumber: id }],
      },
      include: {
        items: true,
        address: true,
        statusHistory: { orderBy: { createdAt: "asc" } },
        payments: { orderBy: { createdAt: "desc" } },
        refunds: true,
        shipment: { include: { events: { orderBy: { occurredAt: "desc" } } } },
        localDelivery: true,
      },
    });
    if (!order) throw new NotFoundError("Order not found.");
    return ok({ order });
  } catch (err) {
    return handleApiError(err);
  }
}

const cancelSchema = z.object({
  reason: z.string().trim().min(3, "Provide a cancellation reason").max(300),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const customer = await requireCustomer();
    const { id } = await context.params;
    const { reason } = cancelSchema.parse(await req.json());

    const order = await prisma.order.findFirst({
      where: { id, customerId: customer.id },
    });
    if (!order) throw new NotFoundError("Order not found.");

    const cancellable = ["PENDING", "CONFIRMED", "PROCESSING"];
    if (!cancellable.includes(order.orderStatus)) {
      throw new AppError(
        "This order can no longer be cancelled because it has already been packed or dispatched.",
        400,
        "ORDER_NOT_CANCELLABLE"
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      await releaseOrderStockTx(tx, order.id, "RELEASED", `Customer cancelled: ${reason}`);
      const o = await tx.order.update({
        where: { id: order.id },
        data: {
          orderStatus: "CANCELLED",
          cancelledAt: new Date(),
          cancelReason: reason,
        },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          previousStatus: order.orderStatus,
          newStatus: "CANCELLED",
          note: `Customer requested cancellation: ${reason}`,
        },
      });
      return o;
    });

    return ok({ order: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

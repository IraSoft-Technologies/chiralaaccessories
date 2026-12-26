import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { ORDER_STATUS_TRANSITIONS, PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { AppError, NotFoundError } from "@/lib/errors";
import { releaseOrderStockTx } from "@/services/inventory.service";
import { createCourierShipment } from "@/integrations/shiprocket";
import { recordAuditLog } from "@/services/audit.service";
import { dispatchNotification } from "@/services/notification.service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin(PERMISSIONS.ORDERS_VIEW);
    const { id } = await context.params;
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        customer: true,
        items: true,
        address: true,
        statusHistory: { orderBy: { createdAt: "asc" } },
        payments: { orderBy: { createdAt: "desc" } },
        refunds: true,
        shipment: { include: { events: { orderBy: { occurredAt: "desc" } } } },
        localDelivery: true,
      },
    });
    if (!order) throw new NotFoundError("Order not found");
    return ok({ order });
  } catch (err) {
    return handleApiError(err);
  }
}

const updateOrderSchema = z.object({
  orderStatus: z
    .enum([
      "PENDING",
      "CONFIRMED",
      "PROCESSING",
      "PACKED",
      "SHIPPED",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
      "CANCELLED",
      "PAYMENT_FAILED",
      "RETURNED",
      "REFUNDED",
    ])
    .optional(),
  note: z.string().trim().max(400).optional(),
  createShipment: z.boolean().optional(),
  localDeliveryAssign: z
    .object({
      staffName: z.string().trim().min(2).max(120),
      staffPhone: z.string().trim().min(8).max(15),
    })
    .optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.ORDERS_MANAGE);
    const { id } = await context.params;
    const parsed = updateOrderSchema.parse(await req.json());

    const order = await prisma.order.findUnique({
      where: { id },
      include: { customer: true, items: true, address: true },
    });
    if (!order) throw new NotFoundError("Order not found");

    if (parsed.createShipment) {
      if (!order.address) {
        throw new AppError("Order has no shipping address.");
      }
      const shipResult = await createCourierShipment({
        orderNumber: order.orderNumber,
        customerName: order.address.recipientName,
        customerPhone: order.address.mobileNumber,
        addressLine1: order.address.line1,
        city: order.address.city,
        state: order.address.state,
        pincode: order.address.pincode,
        items: order.items.map((i) => ({
          name: i.productNameSnapshot,
          sku: i.skuSnapshot,
          units: i.quantity,
          sellingPrice: Number(i.unitPrice),
        })),
        subtotal: Number(order.subtotal),
        weightGrams: 500 * order.items.reduce((a, i) => a + i.quantity, 0),
        paymentMethod: order.paymentMethod === "COD" ? "COD" : "Prepaid",
      });

      const shipment = await prisma.shipment.upsert({
        where: { orderId: order.id },
        update: {
          courierName: shipResult.courierName,
          awbNumber: shipResult.awbNumber,
          trackingUrl: shipResult.trackingUrl,
          status: "LABEL_GENERATED",
        },
        create: {
          orderId: order.id,
          provider: shipResult.provider,
          providerOrderId: shipResult.providerOrderId,
          providerShipmentId: shipResult.providerShipmentId,
          courierName: shipResult.courierName,
          awbNumber: shipResult.awbNumber,
          trackingUrl: shipResult.trackingUrl,
          status: "LABEL_GENERATED",
          shippingCost: shipResult.shippingCost,
          events: {
            create: {
              status: "LABEL_GENERATED",
              description: `Shipment created via ${shipResult.courierName}`,
              occurredAt: new Date(),
            },
          },
        },
      });

      await dispatchNotification({
        customerId: order.customerId,
        eventCode: "ORDER_SHIPPED",
        channel: "WHATSAPP",
        recipient: order.customer.mobileNumber,
        body: `Your order ${order.orderNumber} is packed & ready with ${shipResult.courierName}. AWB: ${shipResult.awbNumber}. Track: ${shipResult.trackingUrl}`,
        templateName: "order_shipped",
        templateParams: [order.orderNumber, shipResult.courierName, shipResult.awbNumber],
      });

      await recordAuditLog({
        adminUserId: admin.id,
        action: "SHIPMENT_CREATED",
        entityType: "Order",
        entityId: id,
        summary: `Created shipment AWB ${shipResult.awbNumber} for ${order.orderNumber}`,
      });

      return ok({ shipment });
    }

    if (parsed.localDeliveryAssign) {
      const ld = await prisma.localDelivery.upsert({
        where: { orderId: order.id },
        update: {
          assignedStaffName: parsed.localDeliveryAssign.staffName,
          assignedStaffPhone: parsed.localDeliveryAssign.staffPhone,
          status: "ASSIGNED",
        },
        create: {
          orderId: order.id,
          assignedStaffName: parsed.localDeliveryAssign.staffName,
          assignedStaffPhone: parsed.localDeliveryAssign.staffPhone,
          status: "ASSIGNED",
          deliveryFee: order.shippingCharge,
          codAmount: order.paymentMethod === "COD" ? order.grandTotal : 0,
        },
      });
      return ok({ localDelivery: ld });
    }

    if (parsed.orderStatus && parsed.orderStatus !== order.orderStatus) {
      const allowed = ORDER_STATUS_TRANSITIONS[order.orderStatus] ?? [];
      if (!allowed.includes(parsed.orderStatus)) {
        throw new AppError(
          `Cannot transition order from ${order.orderStatus} to ${parsed.orderStatus}.`,
          400,
          "INVALID_STATUS_TRANSITION"
        );
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (parsed.orderStatus === "CANCELLED") {
          await releaseOrderStockTx(
            tx,
            order.id,
            "RELEASED",
            parsed.note || "Cancelled by admin",
            admin.id
          );
        }
        const o = await tx.order.update({
          where: { id: order.id },
          data: {
            orderStatus: parsed.orderStatus,
            ...(parsed.orderStatus === "CANCELLED"
              ? { cancelledAt: new Date(), cancelReason: parsed.note || "Admin cancelled" }
              : {}),
          },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            previousStatus: order.orderStatus,
            newStatus: parsed.orderStatus!,
            note: parsed.note || `Updated to ${parsed.orderStatus}`,
            changedById: admin.id,
          },
        });
        return o;
      });

      await recordAuditLog({
        adminUserId: admin.id,
        action: "ORDER_STATUS_UPDATED",
        entityType: "Order",
        entityId: id,
        summary: `Order ${order.orderNumber}: ${order.orderStatus} -> ${parsed.orderStatus}`,
      });

      await dispatchNotification({
        customerId: order.customerId,
        eventCode: `ORDER_${parsed.orderStatus}`,
        channel: "WHATSAPP",
        recipient: order.customer.mobileNumber,
        body: `Order ${order.orderNumber} status update: ${parsed.orderStatus.replace(/_/g, " ")}.`,
      });

      return ok({ order: updated });
    }

    return ok({ order });
  } catch (err) {
    return handleApiError(err);
  }
}

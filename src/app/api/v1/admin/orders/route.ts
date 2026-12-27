import { z } from "zod";
import type { OrderStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError, getPagination } from "@/lib/api-response";
import { addressSchema, positiveIntSchema } from "@/lib/validators";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { createOrderFromLines } from "@/services/order.service";
import { recordAuditLog } from "@/services/audit.service";

export async function GET(req: Request) {
  try {
    await requireAdmin(PERMISSIONS.ORDERS_VIEW);
    const sp = new URL(req.url).searchParams;
    const { page, limit, skip } = getPagination(sp);
    const q = sp.get("q")?.trim();
    const status = sp.get("status")?.trim();
    const source = sp.get("source")?.trim();

    const where: Prisma.OrderWhereInput = {
      ...(status && status !== "ALL"
        ? { orderStatus: status as OrderStatus }
        : {}),
      ...(source && source !== "ALL"
        ? { source: source as "WEBSITE" | "WHATSAPP" | "ADMIN" }
        : {}),
      ...(q
        ? {
            OR: [
              { orderNumber: { contains: q, mode: "insensitive" } },
              { customer: { fullName: { contains: q, mode: "insensitive" } } },
              { customer: { mobileNumber: { contains: q } } },
              { customer: { email: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    };

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          customer: {
            select: { id: true, fullName: true, mobileNumber: true, email: true, customerCode: true },
          },
          items: true,
          address: true,
          payments: { orderBy: { createdAt: "desc" }, take: 1 },
          shipment: true,
          localDelivery: true,
        },
      }),
      prisma.order.count({ where }),
    ]);

    return ok({ orders }, 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const manualOrderSchema = z.object({
  customerId: z.string().uuid(),
  source: z.enum(["ADMIN", "WHATSAPP"]).default("ADMIN"),
  lines: z.array(
    z.object({
      productId: z.string().uuid(),
      quantity: positiveIntSchema,
    })
  ).min(1),
  address: addressSchema,
  deliveryType: z.enum(["LOCAL", "COURIER"]),
  paymentMethod: z.enum(["RAZORPAY", "RAZORPAY_UPI", "MANUAL_UPI", "COD"]),
  manualReferenceUtr: z.string().trim().max(120).optional().nullable(),
  couponCode: z.string().trim().max(40).optional().nullable(),
  adminNotes: z.string().trim().max(500).optional().nullable(),
  whatsappEnquiryId: z.string().uuid().optional().nullable(),
});

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.ORDERS_MANAGE);
    const parsed = manualOrderSchema.parse(await req.json());

    const result = await createOrderFromLines({
      customerId: parsed.customerId,
      source: parsed.source,
      lines: parsed.lines,
      address: parsed.address,
      deliveryType: parsed.deliveryType,
      paymentMethod: parsed.paymentMethod,
      manualReferenceUtr: parsed.manualReferenceUtr,
      couponCode: parsed.couponCode,
      adminNotes: parsed.adminNotes,
      adminUserId: admin.id,
      whatsappEnquiryId: parsed.whatsappEnquiryId,
    });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "ORDER_CREATED_MANUAL",
      entityType: "Order",
      entityId: result.order.id,
      summary: `Created ${parsed.source} order ${result.order.orderNumber} (₹${Number(result.order.grandTotal)})`,
    });

    return created(result);
  } catch (err) {
    return handleApiError(err);
  }
}

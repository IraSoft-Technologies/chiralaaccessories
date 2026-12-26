import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError } from "@/lib/api-response";
import { addressSchema } from "@/lib/validators";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { generateCode } from "@/lib/utils";
import { createOrderFromLines } from "@/services/order.service";
import { recordAuditLog } from "@/services/audit.service";
import { AppError, NotFoundError } from "@/lib/errors";

export async function GET() {
  try {
    await requireAdmin(PERMISSIONS.WHATSAPP_MANAGE);
    const [enquiries, messages] = await Promise.all([
      prisma.whatsAppEnquiry.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          product: {
            select: {
              id: true,
              name: true,
              productCode: true,
              regularPrice: true,
              memberPrice: true,
            },
          },
          customer: { select: { id: true, fullName: true, mobileNumber: true } },
          convertedOrder: { select: { id: true, orderNumber: true, orderStatus: true } },
        },
      }),
      prisma.whatsAppMessage.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ]);
    return ok({ enquiries, messages });
  } catch (err) {
    return handleApiError(err);
  }
}

const convertSchema = z.object({
  enquiryId: z.string().uuid(),
  customerPhone: z.string().trim().min(10).max(15),
  customerName: z.string().trim().min(2).max(120),
  address: addressSchema,
  deliveryType: z.enum(["LOCAL", "COURIER"]),
  paymentMethod: z.enum(["MANUAL_UPI", "COD", "RAZORPAY"]),
  manualReferenceUtr: z.string().trim().max(120).optional().nullable(),
});

/**
 * Converts a WhatsApp enquiry into a confirmed centralized order.
 * Only at THIS step is stock reserved/deducted atomically.
 */
export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.WHATSAPP_MANAGE);
    const parsed = convertSchema.parse(await req.json());

    const enquiry = await prisma.whatsAppEnquiry.findUnique({
      where: { id: parsed.enquiryId },
    });
    if (!enquiry) throw new NotFoundError("Enquiry not found");
    if (enquiry.status === "CONVERTED" && enquiry.convertedOrderId) {
      throw new AppError("Enquiry has already been converted to an order.");
    }

    const mobile = parsed.customerPhone.replace(/\D/g, "").slice(-10);
    let customer = await prisma.customer.findUnique({
      where: { mobileNumber: mobile },
    });
    if (!customer) {
      customer = await prisma.customer.create({
        data: {
          customerCode: generateCode("CA-CUST"),
          mobileNumber: mobile,
          fullName: parsed.customerName,
          isVerified: false,
        },
      });
    }

    const result = await createOrderFromLines({
      customerId: customer.id,
      source: "WHATSAPP",
      lines: [{ productId: enquiry.productId, quantity: enquiry.quantity }],
      address: parsed.address,
      deliveryType: parsed.deliveryType,
      paymentMethod: parsed.paymentMethod,
      manualReferenceUtr: parsed.manualReferenceUtr,
      adminNotes: `Converted from WhatsApp enquiry ${enquiry.enquiryCode}`,
      adminUserId: admin.id,
      whatsappEnquiryId: enquiry.id,
    });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "WHATSAPP_ENQUIRY_CONVERTED",
      entityType: "Order",
      entityId: result.order.id,
      summary: `Converted ${enquiry.enquiryCode} to order ${result.order.orderNumber}`,
    });

    return created(result);
  } catch (err) {
    return handleApiError(err);
  }
}

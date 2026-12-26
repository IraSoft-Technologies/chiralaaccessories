import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { verifyManualUpiPaymentAdmin } from "@/services/payment.service";
import { recordAuditLog } from "@/services/audit.service";

export async function GET(req: Request) {
  try {
    await requireAdmin(PERMISSIONS.PAYMENTS_VIEW);
    const status = new URL(req.url).searchParams.get("status");
    const payments = await prisma.payment.findMany({
      where:
        status && status !== "ALL"
          ? {
              status: status as
                | "PENDING"
                | "AWAITING_VERIFICATION"
                | "PAID"
                | "FAILED"
                | "PARTIALLY_REFUNDED"
                | "REFUNDED"
                | "CANCELLED",
            }
          : {},
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        order: { select: { orderNumber: true, orderStatus: true, grandTotal: true } },
        customer: { select: { fullName: true, mobileNumber: true } },
      },
    });
    return ok({ payments });
  } catch (err) {
    return handleApiError(err);
  }
}

const verifySchema = z.object({
  paymentId: z.string().uuid(),
  approved: z.boolean(),
  note: z.string().trim().min(2).max(300),
});

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.PAYMENTS_VERIFY);
    const parsed = verifySchema.parse(await req.json());
    const payment = await verifyManualUpiPaymentAdmin({
      ...parsed,
      adminUserId: admin.id,
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: parsed.approved ? "PAYMENT_APPROVED" : "PAYMENT_REJECTED",
      entityType: "Payment",
      entityId: payment.id,
      summary: `${parsed.approved ? "Approved" : "Rejected"} payment ${payment.id}: ${parsed.note}`,
    });
    return ok({ payment });
  } catch (err) {
    return handleApiError(err);
  }
}

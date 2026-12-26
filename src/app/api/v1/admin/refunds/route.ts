import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { createOrderRefundAdmin } from "@/services/payment.service";
import { recordAuditLog } from "@/services/audit.service";

export async function GET() {
  try {
    await requireAdmin(PERMISSIONS.REFUNDS_MANAGE);
    const refunds = await prisma.refund.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        order: { select: { orderNumber: true, grandTotal: true } },
        payment: { select: { method: true, providerPaymentId: true } },
      },
    });
    return ok({ refunds });
  } catch (err) {
    return handleApiError(err);
  }
}

const refundSchema = z.object({
  orderId: z.string().uuid(),
  amount: z.coerce.number().positive(),
  reason: z.string().trim().min(3).max(300),
});

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.REFUNDS_MANAGE);
    const parsed = refundSchema.parse(await req.json());
    const refund = await createOrderRefundAdmin({
      ...parsed,
      adminUserId: admin.id,
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "REFUND_INITIATED",
      entityType: "Refund",
      entityId: refund.id,
      summary: `Refund ₹${parsed.amount} for order ${parsed.orderId}: ${parsed.reason}`,
    });
    return created({ refund });
  } catch (err) {
    return handleApiError(err);
  }
}

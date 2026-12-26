import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/auth";
import { ok, created, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { initiateMembershipPurchase } from "@/services/membership.service";

export async function GET() {
  try {
    const customer = await requireCustomer();
    const memberships = await prisma.membership.findMany({
      where: { customerId: customer.id },
      orderBy: { createdAt: "desc" },
      include: {
        plan: { include: { benefits: { orderBy: { displayOrder: "asc" } } } },
        payments: { orderBy: { createdAt: "desc" } },
      },
    });
    return ok({
      activeMembership: customer.activeMembership,
      memberships,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const purchaseSchema = z.object({
  planId: z.string().uuid(),
  paymentMethod: z.enum(["RAZORPAY", "RAZORPAY_UPI", "MANUAL_UPI"]).default("RAZORPAY"),
  manualReferenceUtr: z.string().trim().max(120).optional().nullable(),
});

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const customer = await requireCustomer();
    const parsed = purchaseSchema.parse(await req.json());
    const result = await initiateMembershipPurchase({
      customerId: customer.id,
      planId: parsed.planId,
      paymentMethod: parsed.paymentMethod,
      manualReferenceUtr: parsed.manualReferenceUtr,
    });
    return created(result);
  } catch (err) {
    return handleApiError(err);
  }
}

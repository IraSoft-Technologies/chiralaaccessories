import { z } from "zod";
import { requireCustomer } from "@/lib/auth";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { verifyAndConfirmOrderPayment } from "@/services/payment.service";

const verifySchema = z.object({
  orderId: z.string().uuid(),
  providerOrderId: z.string().min(3),
  providerPaymentId: z.string().min(3),
  signature: z.string().min(8),
});

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const customer = await requireCustomer();
    const parsed = verifySchema.parse(await req.json());
    const result = await verifyAndConfirmOrderPayment({
      ...parsed,
      customerId: customer.id,
    });
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}

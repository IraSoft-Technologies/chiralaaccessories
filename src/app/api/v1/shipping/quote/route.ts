import { z } from "zod";
import { getCurrentCustomer } from "@/lib/auth";
import { ok, handleApiError } from "@/lib/api-response";
import { pincodeSchema } from "@/lib/validators";
import { calculateShippingQuote } from "@/services/shipping.service";

const quoteSchema = z.object({
  pincode: pincodeSchema,
  deliveryType: z.enum(["LOCAL", "COURIER"]),
  subtotal: z.coerce.number().nonnegative(),
  paymentMethod: z
    .enum(["RAZORPAY", "RAZORPAY_UPI", "MANUAL_UPI", "COD"])
    .default("RAZORPAY"),
  weightGrams: z.coerce.number().int().positive().optional(),
});

export async function POST(req: Request) {
  try {
    const parsed = quoteSchema.parse(await req.json());
    const customer = await getCurrentCustomer();
    const quote = await calculateShippingQuote({
      ...parsed,
      memberHasFreeLocalDelivery: Boolean(
        customer?.activeMembership?.freeLocalDelivery
      ),
    });
    return ok({ quote });
  } catch (err) {
    return handleApiError(err);
  }
}

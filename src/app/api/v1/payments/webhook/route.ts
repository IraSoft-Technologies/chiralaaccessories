import { ok, handleApiError } from "@/lib/api-response";
import { processRazorpayWebhook } from "@/services/payment.service";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signatureHeader = req.headers.get("x-razorpay-signature");
    const eventIdHeader = req.headers.get("x-razorpay-event-id");

    const result = await processRazorpayWebhook({
      rawBody,
      signatureHeader,
      eventIdHeader,
    });
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}

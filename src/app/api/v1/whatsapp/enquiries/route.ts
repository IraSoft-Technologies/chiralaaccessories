import { prisma } from "@/lib/prisma";
import { getCurrentCustomer } from "@/lib/auth";
import { created, handleApiError } from "@/lib/api-response";
import { whatsAppEnquirySchema } from "@/lib/validators";
import { getEnv } from "@/lib/env";
import { buildWhatsAppOrderUrl, generateCode } from "@/lib/utils";
import { NotFoundError } from "@/lib/errors";

/**
 * Logs a WhatsApp product enquiry and returns the prefilled wa.me link.
 * IMPORTANT: Enquiries NEVER reserve or deduct stock. Stock is only affected
 * when an administrator converts the enquiry into a confirmed order.
 */
export async function POST(req: Request) {
  try {
    const parsed = whatsAppEnquirySchema.parse(await req.json());
    const customer = await getCurrentCustomer();
    const env = getEnv();

    const product = await prisma.product.findUnique({
      where: { id: parsed.productId },
      select: { id: true, name: true, productCode: true, slug: true },
    });
    if (!product) throw new NotFoundError("Product not found.");

    const productUrl = `${env.NEXT_PUBLIC_APP_URL}/products/${product.slug}`;
    const whatsappUrl = buildWhatsAppOrderUrl({
      businessNumber: env.NEXT_PUBLIC_BUSINESS_WHATSAPP_NUMBER,
      productName: product.name,
      productCode: product.productCode,
      quantity: parsed.quantity,
      productUrl,
    });

    const prefilledMessage = [
      "Hello Chirala Accessories!",
      `Product: ${product.name}`,
      `Product ID: ${product.productCode}`,
      `Quantity: ${parsed.quantity}`,
      `Link: ${productUrl}`,
    ].join("\n");

    const enquiry = await prisma.whatsAppEnquiry.create({
      data: {
        enquiryCode: generateCode("WA-ENQ"),
        customerId: customer?.id ?? null,
        customerName: parsed.customerName || customer?.fullName || null,
        customerPhone: parsed.customerPhone || customer?.mobileNumber || null,
        productId: product.id,
        quantity: parsed.quantity,
        prefilledMessage,
        status: "NEW",
        notes: parsed.notes ?? null,
      },
    });

    return created({ enquiry, whatsappUrl });
  } catch (err) {
    return handleApiError(err);
  }
}

import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/auth";
import { created, handleApiError } from "@/lib/api-response";
import { checkoutSchema } from "@/lib/validators";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { assertRateLimit, getClientIp } from "@/lib/rate-limit";
import { createOrderFromLines } from "@/services/order.service";
import { AppError, NotFoundError } from "@/lib/errors";

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const ip = getClientIp(req);
    assertRateLimit({ key: `checkout:${ip}`, maxRequests: 20, windowSeconds: 60 });

    const customer = await requireCustomer();
    const parsed = checkoutSchema.parse(await req.json());

    let address;
    if (parsed.addressId) {
      const saved = await prisma.customerAddress.findFirst({
        where: { id: parsed.addressId, customerId: customer.id },
      });
      if (!saved) throw new NotFoundError("Selected delivery address not found.");
      address = {
        recipientName: saved.recipientName,
        mobileNumber: saved.mobileNumber,
        line1: saved.line1,
        line2: saved.line2,
        landmark: saved.landmark,
        city: saved.city,
        state: saved.state,
        pincode: saved.pincode,
        country: saved.country,
      };
    } else if (parsed.newAddress) {
      const saved = await prisma.customerAddress.create({
        data: {
          customerId: customer.id,
          label: parsed.newAddress.label,
          recipientName: parsed.newAddress.recipientName,
          mobileNumber: parsed.newAddress.mobileNumber,
          line1: parsed.newAddress.line1,
          line2: parsed.newAddress.line2 || null,
          landmark: parsed.newAddress.landmark || null,
          city: parsed.newAddress.city,
          state: parsed.newAddress.state,
          pincode: parsed.newAddress.pincode,
          country: parsed.newAddress.country,
          isDefault: parsed.newAddress.isDefault,
        },
      });
      address = saved;
    } else {
      throw new AppError("Please select or provide a delivery address.");
    }

    const cart = await prisma.cart.findUnique({
      where: { customerId: customer.id },
      include: { items: true },
    });
    if (!cart || cart.items.length === 0) {
      throw new AppError("Your shopping cart is empty.", 400, "EMPTY_CART");
    }

    const result = await createOrderFromLines({
      customerId: customer.id,
      source: "WEBSITE",
      lines: cart.items.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        quantity: i.quantity,
      })),
      address,
      deliveryType: parsed.deliveryType,
      paymentMethod: parsed.paymentMethod,
      couponCode: parsed.couponCode ?? cart.couponCode,
      manualReferenceUtr: parsed.manualReferenceUtr,
      customerNotes: parsed.customerNotes,
      clearCart: true,
    });

    return created(result);
  } catch (err) {
    return handleApiError(err);
  }
}

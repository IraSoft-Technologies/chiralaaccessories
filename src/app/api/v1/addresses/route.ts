import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/auth";
import { ok, created, handleApiError } from "@/lib/api-response";
import { addressSchema } from "@/lib/validators";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";

export async function GET() {
  try {
    const customer = await requireCustomer();
    const addresses = await prisma.customerAddress.findMany({
      where: { customerId: customer.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
    return ok({ addresses });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const customer = await requireCustomer();
    const parsed = addressSchema.parse(await req.json());

    const address = await prisma.$transaction(async (tx) => {
      if (parsed.isDefault) {
        await tx.customerAddress.updateMany({
          where: { customerId: customer.id, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.customerAddress.create({
        data: {
          customerId: customer.id,
          label: parsed.label,
          recipientName: parsed.recipientName,
          mobileNumber: parsed.mobileNumber,
          line1: parsed.line1,
          line2: parsed.line2 || null,
          landmark: parsed.landmark || null,
          city: parsed.city,
          state: parsed.state,
          pincode: parsed.pincode,
          country: parsed.country,
          isDefault: parsed.isDefault,
        },
      });
    });

    return created({ address });
  } catch (err) {
    return handleApiError(err);
  }
}

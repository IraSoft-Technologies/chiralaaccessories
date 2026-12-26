import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/auth";
import { ok, handleApiError } from "@/lib/api-response";
import { addressSchema } from "@/lib/validators";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { NotFoundError } from "@/lib/errors";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const customer = await requireCustomer();
    const { id } = await context.params;
    const existing = await prisma.customerAddress.findFirst({
      where: { id, customerId: customer.id },
    });
    if (!existing) throw new NotFoundError("Address not found.");
    const parsed = addressSchema.partial().parse(await req.json());

    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.isDefault) {
        await tx.customerAddress.updateMany({
          where: { customerId: customer.id, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.customerAddress.update({
        where: { id },
        data: parsed,
      });
    });
    return ok({ address: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const customer = await requireCustomer();
    const { id } = await context.params;
    const res = await prisma.customerAddress.deleteMany({
      where: { id, customerId: customer.id },
    });
    if (res.count === 0) throw new NotFoundError("Address not found.");
    return ok({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}

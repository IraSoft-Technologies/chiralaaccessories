import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentCustomer, requireCustomer } from "@/lib/auth";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";

export async function GET() {
  try {
    const customer = await getCurrentCustomer();
    return ok({ customer });
  } catch (err) {
    return handleApiError(err);
  }
}

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal("")),
  marketingOptIn: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const customer = await requireCustomer();
    const parsed = updateProfileSchema.parse(await req.json());
    const updated = await prisma.customer.update({
      where: { id: customer.id },
      data: {
        ...(parsed.fullName ? { fullName: parsed.fullName } : {}),
        ...(parsed.email !== undefined
          ? { email: parsed.email ? parsed.email.toLowerCase() : null }
          : {}),
        ...(parsed.marketingOptIn !== undefined
          ? {
              marketingOptIn: parsed.marketingOptIn,
              consentAt: parsed.marketingOptIn ? new Date() : undefined,
            }
          : {}),
      },
      select: {
        id: true,
        customerCode: true,
        fullName: true,
        mobileNumber: true,
        email: true,
        marketingOptIn: true,
      },
    });
    return ok({ customer: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

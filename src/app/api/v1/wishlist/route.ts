import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/auth";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";

export async function GET() {
  try {
    const customer = await requireCustomer();
    const items = await prisma.wishlistItem.findMany({
      where: { customerId: customer.id },
      orderBy: { createdAt: "desc" },
      include: {
        product: {
          include: {
            images: { orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }], take: 1 },
            category: true,
          },
        },
      },
    });
    return ok({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

const toggleSchema = z.object({ productId: z.string().uuid() });

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const customer = await requireCustomer();
    const { productId } = toggleSchema.parse(await req.json());
    const existing = await prisma.wishlistItem.findUnique({
      where: {
        customerId_productId: { customerId: customer.id, productId },
      },
    });
    if (existing) {
      await prisma.wishlistItem.delete({ where: { id: existing.id } });
      return ok({ wishlisted: false });
    }
    await prisma.wishlistItem.create({
      data: { customerId: customer.id, productId },
    });
    return ok({ wishlisted: true });
  } catch (err) {
    return handleApiError(err);
  }
}

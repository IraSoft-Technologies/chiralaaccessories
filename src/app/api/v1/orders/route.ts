import { prisma } from "@/lib/prisma";
import { requireCustomer } from "@/lib/auth";
import { ok, handleApiError, getPagination } from "@/lib/api-response";

export async function GET(req: Request) {
  try {
    const customer = await requireCustomer();
    const { page, limit, skip } = getPagination(new URL(req.url).searchParams);

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where: { customerId: customer.id },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          items: true,
          address: true,
          shipment: { include: { events: { orderBy: { occurredAt: "desc" } } } },
          localDelivery: true,
          payments: { orderBy: { createdAt: "desc" }, take: 1 },
        },
      }),
      prisma.order.count({ where: { customerId: customer.id } }),
    ]);

    return ok({ orders }, 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

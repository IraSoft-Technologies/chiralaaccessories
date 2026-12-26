import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError, getPagination } from "@/lib/api-response";

export async function GET(req: Request) {
  try {
    await requireAdmin(PERMISSIONS.INVENTORY_VIEW);
    const sp = new URL(req.url).searchParams;
    const { page, limit, skip } = getPagination(sp);
    const productId = sp.get("productId") || undefined;

    const where = productId ? { productId } : {};
    const [movements, total] = await Promise.all([
      prisma.stockMovement.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          product: { select: { name: true, productCode: true } },
          performedBy: { select: { fullName: true, email: true } },
        },
      }),
      prisma.stockMovement.count({ where }),
    ]);

    return ok({ movements }, 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

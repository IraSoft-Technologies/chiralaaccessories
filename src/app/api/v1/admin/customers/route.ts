import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError, getPagination } from "@/lib/api-response";

export async function GET(req: Request) {
  try {
    await requireAdmin(PERMISSIONS.CUSTOMERS_VIEW);
    const sp = new URL(req.url).searchParams;
    const { page, limit, skip } = getPagination(sp);
    const q = sp.get("q")?.trim();

    const where: Prisma.CustomerWhereInput = q
      ? {
          OR: [
            { fullName: { contains: q, mode: "insensitive" } },
            { mobileNumber: { contains: q } },
            { customerCode: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : {};

    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          memberships: {
            where: { status: "ACTIVE" },
            take: 1,
            include: { plan: { select: { name: true } } },
          },
          _count: { select: { orders: true, addresses: true } },
        },
      }),
      prisma.customer.count({ where }),
    ]);

    return ok({ customers }, 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

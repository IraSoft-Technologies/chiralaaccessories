import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError, getPagination } from "@/lib/api-response";

export async function GET(req: Request) {
  try {
    await requireAdminAny([
      PERMISSIONS.CUSTOMERS_VIEW,
      PERMISSIONS.CUSTOMERS_MANAGE,
    ]);
    const sp = new URL(req.url).searchParams;
    const { page, limit, skip } = getPagination(sp);
    const q = sp.get("q")?.trim();
    const status = sp.get("status")?.trim();
    const membership = sp.get("membership")?.trim();
    const flashEmail = sp.get("flashEmail")?.trim();

    const where: Prisma.CustomerWhereInput = {
      ...(status && status !== "ALL"
        ? { status: status as "ACTIVE" | "SUSPENDED" | "DELETED" }
        : {}),
      ...(flashEmail === "SUBSCRIBED"
        ? { flashSaleEmailOptIn: true }
        : flashEmail === "UNSUBSCRIBED"
          ? { flashSaleEmailOptIn: false }
          : {}),
      ...(membership === "ACTIVE"
        ? { memberships: { some: { status: "ACTIVE" } } }
        : membership === "NONE"
          ? { memberships: { none: { status: "ACTIVE" } } }
          : {}),
      ...(q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              { mobileNumber: { contains: q } },
              { customerCode: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [customers, total, totalSubscribed, totalActiveMembers] = await Promise.all([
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
      prisma.customer.count({ where: { flashSaleEmailOptIn: true, status: "ACTIVE" } }),
      prisma.customer.count({ where: { memberships: { some: { status: "ACTIVE" } } } }),
    ]);

    return ok(
      {
        customers,
        stats: { total, totalSubscribed, totalActiveMembers },
      },
      200,
      {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

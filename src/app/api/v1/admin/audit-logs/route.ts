import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError, getPagination } from "@/lib/api-response";

export async function GET(req: Request) {
  try {
    await requireAdmin(PERMISSIONS.AUDIT_LOGS_VIEW);
    const { page, limit, skip } = getPagination(new URL(req.url).searchParams);
    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          adminUser: { select: { fullName: true, email: true } },
        },
      }),
      prisma.auditLog.count(),
    ]);
    return ok({ logs }, 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

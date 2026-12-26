import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError } from "@/lib/api-response";
import { hashPassword } from "@/lib/crypto";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";

export async function GET() {
  try {
    await requireAdmin(PERMISSIONS.ADMIN_USERS_MANAGE);
    const [users, roles] = await Promise.all([
      prisma.adminUser.findMany({
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          email: true,
          fullName: true,
          mobileNumber: true,
          status: true,
          lastLoginAt: true,
          createdAt: true,
          role: { select: { id: true, code: true, name: true } },
        },
      }),
      prisma.role.findMany({
        orderBy: { name: "asc" },
        include: {
          rolePermissions: { include: { permission: true } },
        },
      }),
    ]);
    return ok({ users, roles });
  } catch (err) {
    return handleApiError(err);
  }
}

const createAdminSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(2).max(120),
  mobileNumber: z.string().trim().max(15).optional(),
  password: z.string().min(10, "Password must be at least 10 characters").max(200),
  roleId: z.string().uuid(),
});

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.ADMIN_USERS_MANAGE);
    const parsed = createAdminSchema.parse(await req.json());
    const passwordHash = await hashPassword(parsed.password);
    const user = await prisma.adminUser.create({
      data: {
        email: parsed.email.toLowerCase(),
        fullName: parsed.fullName,
        mobileNumber: parsed.mobileNumber || null,
        passwordHash,
        roleId: parsed.roleId,
        status: "ACTIVE",
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        status: true,
        role: { select: { code: true, name: true } },
      },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "ADMIN_USER_CREATED",
      entityType: "AdminUser",
      entityId: user.id,
      summary: `Created admin user ${user.email} (${user.role.name})`,
    });
    return created({ user });
  } catch (err) {
    return handleApiError(err);
  }
}

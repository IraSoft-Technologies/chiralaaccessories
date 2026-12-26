import { prisma } from "@/lib/prisma";
import { ok, handleApiError } from "@/lib/api-response";
import { adminLoginSchema } from "@/lib/validators";
import { verifyPassword } from "@/lib/crypto";
import { createAdminSession } from "@/lib/auth";
import { assertRateLimit, getClientIp } from "@/lib/rate-limit";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";
import { UnauthorizedError } from "@/lib/errors";

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const ip = getClientIp(req);
    assertRateLimit({ key: `admin-login:${ip}`, maxRequests: 10, windowSeconds: 300 });

    const parsed = adminLoginSchema.parse(await req.json());
    const admin = await prisma.adminUser.findUnique({
      where: { email: parsed.email.toLowerCase() },
      include: {
        role: {
          include: {
            rolePermissions: { include: { permission: true } },
          },
        },
      },
    });

    if (!admin || admin.status !== "ACTIVE") {
      throw new UnauthorizedError("Invalid email or password.");
    }

    const valid = await verifyPassword(parsed.password, admin.passwordHash);
    if (!valid) {
      throw new UnauthorizedError("Invalid email or password.");
    }

    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });

    await createAdminSession(admin.id, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: ip,
    });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "ADMIN_LOGIN",
      entityType: "AdminUser",
      entityId: admin.id,
      summary: `Admin ${admin.email} signed in`,
      ipAddress: ip,
    });

    return ok({
      admin: {
        id: admin.id,
        email: admin.email,
        fullName: admin.fullName,
        roleCode: admin.role.code,
        roleName: admin.role.name,
        permissions: admin.role.rolePermissions.map((rp) => rp.permission.code),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

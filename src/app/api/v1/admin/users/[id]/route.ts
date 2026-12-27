import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { hashPassword } from "@/lib/crypto";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";
import { AppError, NotFoundError } from "@/lib/errors";

const patchUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  mobileNumber: z.string().trim().max(15).optional().nullable(),
  roleId: z.string().uuid().optional(),
  status: z.enum(["ACTIVE", "INVITED", "SUSPENDED", "DISABLED"]).optional(),
  newPassword: z.string().min(10, "Password must be at least 10 characters").max(200).optional(),
  revokeSessions: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([PERMISSIONS.ADMIN_USERS_MANAGE]);
    const { id } = await context.params;
    const parsed = patchUserSchema.parse(await req.json());

    const existing = await prisma.adminUser.findUnique({
      where: { id },
      include: { role: true },
    });
    if (!existing) throw new NotFoundError("Staff account not found.");

    // Prevent self-lockout
    if (
      id === admin.id &&
      parsed.status &&
      parsed.status !== "ACTIVE"
    ) {
      throw new AppError("You cannot suspend or disable your own account.", 400, "SELF_LOCKOUT");
    }

    // Protect the last active Super Admin
    if (
      existing.role.code === "SUPER_ADMIN" &&
      ((parsed.status && parsed.status !== "ACTIVE") ||
        (parsed.roleId && parsed.roleId !== existing.roleId))
    ) {
      const otherActiveSupers = await prisma.adminUser.count({
        where: {
          id: { not: id },
          status: "ACTIVE",
          role: { code: "SUPER_ADMIN" },
        },
      });
      if (otherActiveSupers === 0) {
        throw new AppError(
          "Cannot remove or deactivate the last active Super Admin.",
          409,
          "LAST_SUPER_ADMIN"
        );
      }
    }

    const passwordHash = parsed.newPassword
      ? await hashPassword(parsed.newPassword)
      : undefined;

    const updated = await prisma.$transaction(async (tx) => {
      if (
        parsed.revokeSessions ||
        parsed.newPassword ||
        (parsed.status && parsed.status !== "ACTIVE")
      ) {
        await tx.adminSession.updateMany({
          where: { adminUserId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      return tx.adminUser.update({
        where: { id },
        data: {
          ...(parsed.fullName ? { fullName: parsed.fullName } : {}),
          ...(parsed.mobileNumber !== undefined ? { mobileNumber: parsed.mobileNumber || null } : {}),
          ...(parsed.roleId ? { roleId: parsed.roleId } : {}),
          ...(parsed.status ? { status: parsed.status } : {}),
          ...(passwordHash ? { passwordHash } : {}),
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          mobileNumber: true,
          status: true,
          role: { select: { id: true, code: true, name: true } },
        },
      });
    });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "ADMIN_USER_UPDATED",
      entityType: "AdminUser",
      entityId: id,
      summary: `Updated staff account ${updated.email} (role=${updated.role.name}, status=${updated.status}${parsed.newPassword ? ", password reset" : ""})`,
    });
    return ok({ user: updated });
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
    const admin = await requireAdminAny([PERMISSIONS.ADMIN_USERS_MANAGE]);
    const { id } = await context.params;
    if (id === admin.id) {
      throw new AppError("You cannot disable your own account.", 400, "SELF_LOCKOUT");
    }

    const existing = await prisma.adminUser.findUnique({
      where: { id },
      include: { role: true },
    });
    if (!existing) throw new NotFoundError("Staff account not found.");

    if (existing.role.code === "SUPER_ADMIN") {
      const otherSupers = await prisma.adminUser.count({
        where: { id: { not: id }, status: "ACTIVE", role: { code: "SUPER_ADMIN" } },
      });
      if (otherSupers === 0) {
        throw new AppError("Cannot disable the last active Super Admin.", 409, "LAST_SUPER_ADMIN");
      }
    }

    await prisma.$transaction([
      prisma.adminSession.updateMany({
        where: { adminUserId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      prisma.adminUser.update({
        where: { id },
        data: { status: "DISABLED" },
      }),
    ]);

    await recordAuditLog({
      adminUserId: admin.id,
      action: "ADMIN_USER_DISABLED",
      entityType: "AdminUser",
      entityId: id,
      summary: `Soft-disabled staff account ${existing.email} and revoked active sessions`,
    });
    return ok({ disabled: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}

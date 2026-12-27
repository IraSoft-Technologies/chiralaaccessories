import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";
import { AppError, NotFoundError } from "@/lib/errors";

const patchRoleSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(250).optional().nullable(),
  permissionIds: z.array(z.string().uuid()),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([PERMISSIONS.ROLES_MANAGE]);
    const { id } = await context.params;
    const existing = await prisma.role.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Role not found.");

    if (existing.code === "SUPER_ADMIN") {
      throw new AppError(
        "Super Admin always keeps full permissions and cannot be restricted.",
        400,
        "LOCKED_ROLE"
      );
    }

    const parsed = patchRoleSchema.parse(await req.json());
    const uniquePermIds = Array.from(new Set(parsed.permissionIds));

    const updated = await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      if (uniquePermIds.length > 0) {
        await tx.rolePermission.createMany({
          data: uniquePermIds.map((permissionId) => ({ roleId: id, permissionId })),
        });
      }
      return tx.role.update({
        where: { id },
        data: {
          ...(parsed.name ? { name: parsed.name } : {}),
          ...(parsed.description !== undefined ? { description: parsed.description || null } : {}),
        },
        include: {
          rolePermissions: { include: { permission: true } },
          _count: { select: { adminUsers: true } },
        },
      });
    });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "ROLE_PERMISSIONS_UPDATED",
      entityType: "Role",
      entityId: id,
      summary: `Updated permissions for role "${updated.name}" (${uniquePermIds.length} permission(s))`,
    });
    return ok({ role: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

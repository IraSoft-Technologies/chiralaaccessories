import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";
import { AppError } from "@/lib/errors";

export async function GET() {
  try {
    await requireAdminAny([
      PERMISSIONS.ROLES_MANAGE,
      PERMISSIONS.ADMIN_USERS_MANAGE,
    ]);
    const [roles, permissions] = await Promise.all([
      prisma.role.findMany({
        orderBy: { name: "asc" },
        include: {
          rolePermissions: { include: { permission: true } },
          _count: { select: { adminUsers: true } },
        },
      }),
      prisma.permission.findMany({ orderBy: [{ module: "asc" }, { code: "asc" }] }),
    ]);
    return ok({ roles, permissions });
  } catch (err) {
    return handleApiError(err);
  }
}

const createRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .transform((v) => v.toUpperCase().replace(/[^A-Z0-9_]/g, "_")),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(250).optional().nullable(),
  permissionIds: z.array(z.string().uuid()).default([]),
});

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([PERMISSIONS.ROLES_MANAGE]);
    const parsed = createRoleSchema.parse(await req.json());
    const dup = await prisma.role.findUnique({ where: { code: parsed.code } });
    if (dup) {
      throw new AppError(`Role code "${parsed.code}" already exists.`, 409, "DUPLICATE_ROLE");
    }

    const role = await prisma.role.create({
      data: {
        code: parsed.code,
        name: parsed.name,
        description: parsed.description || null,
        isSystem: false,
        rolePermissions: parsed.permissionIds.length
          ? {
              create: parsed.permissionIds.map((permissionId) => ({
                permissionId,
              })),
            }
          : undefined,
      },
      include: {
        rolePermissions: { include: { permission: true } },
        _count: { select: { adminUsers: true } },
      },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "ROLE_CREATED",
      entityType: "Role",
      entityId: role.id,
      summary: `Created role "${role.name}" with ${parsed.permissionIds.length} permission(s)`,
    });
    return created({ role });
  } catch (err) {
    return handleApiError(err);
  }
}

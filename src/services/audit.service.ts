import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function recordAuditLog(params: {
  adminUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  beforeJson?: unknown;
  afterJson?: unknown;
  ipAddress?: string | null;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        adminUserId: params.adminUserId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        summary: params.summary.slice(0, 400),
        beforeJson:
          params.beforeJson !== undefined
            ? (params.beforeJson as Prisma.InputJsonValue)
            : undefined,
        afterJson:
          params.afterJson !== undefined
            ? (params.afterJson as Prisma.InputJsonValue)
            : undefined,
        ipAddress: params.ipAddress?.slice(0, 64) ?? null,
      },
    });
  } catch (err) {
    console.error("Failed to record audit log:", err);
  }
}

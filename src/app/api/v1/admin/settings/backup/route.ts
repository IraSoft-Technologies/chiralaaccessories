import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { handleApiError } from "@/lib/api-response";
import { recordAuditLog } from "@/services/audit.service";

/**
 * Exports a safe JSON configuration snapshot (NO passwords, NO tokens, NO customer PII).
 */
export async function GET() {
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.SETTINGS_BACKUP,
      PERMISSIONS.SETTINGS_MANAGE,
    ]);
    const [settings, categories, couriers, shippingZones, membershipPlans, templates, coupons, banners, promotions] =
      await Promise.all([
        prisma.siteSetting.findMany({ orderBy: { key: "asc" } }),
        prisma.category.findMany({ orderBy: { displayOrder: "asc" } }),
        prisma.courierCompany.findMany({ orderBy: { name: "asc" } }),
        prisma.shippingZone.findMany({ orderBy: { code: "asc" } }),
        prisma.membershipPlan.findMany({ include: { benefits: true } }),
        prisma.notificationTemplate.findMany({ orderBy: { eventCode: "asc" } }),
        prisma.coupon.findMany({ orderBy: { code: "asc" } }),
        prisma.homepageBanner.findMany({ orderBy: { displayOrder: "asc" } }),
        prisma.promotion.findMany({ orderBy: { displayOrder: "asc" } }),
      ]);

    const snapshot = {
      exportedAt: new Date().toISOString(),
      service: "chirala-accessories-config-backup",
      note: "Contains store configuration only. No secrets, passwords, sessions, or customer PII.",
      settings,
      categories,
      couriers,
      shippingZones,
      membershipPlans,
      templates,
      coupons,
      banners,
      promotions,
    };

    await recordAuditLog({
      adminUserId: admin.id,
      action: "CONFIG_BACKUP_EXPORTED",
      entityType: "SiteSetting",
      summary: "Exported JSON configuration backup snapshot",
    });

    return new NextResponse(JSON.stringify(snapshot, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="chirala-config-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

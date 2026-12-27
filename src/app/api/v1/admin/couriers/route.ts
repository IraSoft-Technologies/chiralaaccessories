import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";
import { AppError } from "@/lib/errors";

export const courierCompanySchema = z.object({
  code: z.string().trim().min(2).max(40).transform((v) => v.toUpperCase().replace(/[^A-Z0-9-_]/g, "-")),
  name: z.string().trim().min(2).max(120),
  contactPerson: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(20).optional().nullable(),
  email: z.string().trim().email().optional().or(z.literal("")).nullable(),
  websiteUrl: z.string().trim().max(500).optional().nullable(),
  trackingUrlTemplate: z.string().trim().max(500).optional().nullable(),
  baseRate: z.coerce.number().min(0).max(100000).default(0),
  freeAboveAmount: z.coerce.number().min(0).max(1000000).optional().nullable(),
  estimatedDaysMin: z.coerce.number().int().min(1).max(60).default(2),
  estimatedDaysMax: z.coerce.number().int().min(1).max(90).default(5),
  codAvailable: z.boolean().default(true),
  isActive: z.boolean().default(true),
  notes: z.string().trim().max(400).optional().nullable(),
});

export async function GET(req: Request) {
  try {
    await requireAdminAny([
      PERMISSIONS.DELIVERY_VIEW,
      PERMISSIONS.DELIVERY_MANAGE,
      PERMISSIONS.ORDERS_MANAGE,
    ]);
    const activeOnly = new URL(req.url).searchParams.get("activeOnly") === "true";
    const couriers = await prisma.courierCompany.findMany({
      where: activeOnly ? { isActive: true } : {},
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      include: { _count: { select: { shipments: true } } },
    });
    return ok({ couriers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.COURIERS_CREATE,
      PERMISSIONS.DELIVERY_MANAGE,
    ]);
    const parsed = courierCompanySchema.parse(await req.json());
    if (parsed.estimatedDaysMax < parsed.estimatedDaysMin) {
      throw new AppError("Max delivery days must be >= min delivery days.");
    }
    const existing = await prisma.courierCompany.findUnique({ where: { code: parsed.code } });
    if (existing) {
      throw new AppError(`Courier code "${parsed.code}" already exists.`, 409, "DUPLICATE_COURIER");
    }
    const courier = await prisma.courierCompany.create({
      data: {
        ...parsed,
        email: parsed.email || null,
        contactPerson: parsed.contactPerson || null,
        phone: parsed.phone || null,
        websiteUrl: parsed.websiteUrl || null,
        trackingUrlTemplate: parsed.trackingUrlTemplate || null,
        freeAboveAmount: parsed.freeAboveAmount ?? null,
        notes: parsed.notes || null,
      },
      include: { _count: { select: { shipments: true } } },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "COURIER_CREATED",
      entityType: "CourierCompany",
      entityId: courier.id,
      summary: `Created courier company ${courier.name} (${courier.code})`,
    });
    return created({ courier });
  } catch (err) {
    return handleApiError(err);
  }
}

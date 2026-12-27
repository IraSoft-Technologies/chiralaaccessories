import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError } from "@/lib/api-response";
import { membershipPlanSchema } from "@/lib/validators";
import { slugify } from "@/lib/utils";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";

export async function GET() {
  try {
    await requireAdmin(PERMISSIONS.MEMBERSHIPS_MANAGE);
    const plans = await prisma.membershipPlan.findMany({
      orderBy: { displayOrder: "asc" },
      include: {
        benefits: { orderBy: { displayOrder: "asc" } },
        _count: { select: { memberships: true } },
      },
    });
    return ok({ plans });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.MEMBERSHIPS_MANAGE);
    const parsed = membershipPlanSchema.parse(await req.json());
    const plan = await prisma.membershipPlan.create({
      data: {
        code: parsed.code.toUpperCase(),
        name: parsed.name,
        slug: parsed.slug ? slugify(parsed.slug) : slugify(parsed.name),
        description: parsed.description,
        fee: parsed.fee,
        validityDays: parsed.validityDays,
        discountMode: parsed.discountMode,
        discountValue: parsed.discountValue,
        flashSaleEarlyAccess: parsed.flashSaleEarlyAccess,
        freeLocalDelivery: parsed.freeLocalDelivery,
        displayOrder: parsed.displayOrder,
        isPopular: parsed.isPopular,
        isActive: parsed.isActive,
        benefits: {
          create: parsed.benefits.map((label, i) => ({ label, displayOrder: i })),
        },
      },
      include: { benefits: true },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "MEMBERSHIP_PLAN_CREATED",
      entityType: "MembershipPlan",
      entityId: plan.id,
      summary: `Created membership plan ${plan.name} (₹${parsed.fee}/${parsed.validityDays}d)`,
    });
    return created({ plan });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchPlanSchema = membershipPlanSchema.partial().extend({ id: z.string().uuid() });

export async function PATCH(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.MEMBERSHIPS_MANAGE);
    const { id, benefits, ...rest } = patchPlanSchema.parse(await req.json());
    const plan = await prisma.$transaction(async (tx) => {
      if (benefits) {
        await tx.membershipPlanBenefit.deleteMany({ where: { planId: id } });
        await tx.membershipPlanBenefit.createMany({
          data: benefits.map((label, i) => ({ planId: id, label, displayOrder: i })),
        });
      }
      return tx.membershipPlan.update({
        where: { id },
        data: rest,
        include: { benefits: { orderBy: { displayOrder: "asc" } } },
      });
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "MEMBERSHIP_PLAN_UPDATED",
      entityType: "MembershipPlan",
      entityId: id,
      summary: `Updated membership plan ${plan.name} (₹${Number(plan.fee)} / ${plan.validityDays}d, active=${plan.isActive})`,
    });
    return ok({ plan });
  } catch (err) {
    return handleApiError(err);
  }
}

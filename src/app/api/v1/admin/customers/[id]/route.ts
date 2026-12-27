import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdminAny } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";
import { NotFoundError } from "@/lib/errors";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminAny([
      PERMISSIONS.CUSTOMERS_VIEW,
      PERMISSIONS.CUSTOMERS_MANAGE,
    ]);
    const { id } = await context.params;
    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        addresses: { orderBy: { isDefault: "desc" } },
        memberships: {
          orderBy: { createdAt: "desc" },
          include: { plan: { select: { name: true, validityDays: true } } },
        },
        orders: {
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            orderNumber: true,
            orderStatus: true,
            paymentStatus: true,
            paymentMethod: true,
            grandTotal: true,
            createdAt: true,
          },
        },
        subscriptionLogs: {
          orderBy: { createdAt: "desc" },
          take: 30,
          include: { changedByAdmin: { select: { fullName: true, email: true } } },
        },
      },
    });
    if (!customer) throw new NotFoundError("Customer not found.");
    return ok({ customer });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchCustomerSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  flashSaleEmailOptIn: z.boolean().optional(),
  marketingOptIn: z.boolean().optional(),
  subscriptionNotes: z.string().trim().max(300).optional().nullable(),
  reason: z.string().trim().max(300).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdminAny([
      PERMISSIONS.CUSTOMERS_EDIT,
      PERMISSIONS.CUSTOMERS_SUBSCRIPTIONS,
      PERMISSIONS.CUSTOMERS_MANAGE,
    ]);
    const { id } = await context.params;
    const parsed = patchCustomerSchema.parse(await req.json());

    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Customer not found.");

    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      if (
        parsed.flashSaleEmailOptIn !== undefined &&
        parsed.flashSaleEmailOptIn !== existing.flashSaleEmailOptIn
      ) {
        await tx.customerSubscriptionLog.create({
          data: {
            customerId: id,
            channel: "FLASH_SALE_EMAIL",
            previousState: existing.flashSaleEmailOptIn,
            newState: parsed.flashSaleEmailOptIn,
            source: "ADMIN_ACTION",
            reason: parsed.reason || parsed.subscriptionNotes || "Admin subscription update",
            changedByAdminId: admin.id,
          },
        });
      }

      if (
        parsed.marketingOptIn !== undefined &&
        parsed.marketingOptIn !== existing.marketingOptIn
      ) {
        await tx.customerSubscriptionLog.create({
          data: {
            customerId: id,
            channel: "MARKETING_WHATSAPP",
            previousState: existing.marketingOptIn,
            newState: parsed.marketingOptIn,
            source: "ADMIN_ACTION",
            reason: parsed.reason || parsed.subscriptionNotes || "Admin consent update",
            changedByAdminId: admin.id,
          },
        });
      }

      if (parsed.status === "SUSPENDED") {
        await tx.customerSession.updateMany({
          where: { customerId: id, revokedAt: null },
          data: { revokedAt: now },
        });
      }

      const turningOffEmail =
        parsed.flashSaleEmailOptIn === false && existing.flashSaleEmailOptIn;
      const turningOnEmail =
        parsed.flashSaleEmailOptIn === true && !existing.flashSaleEmailOptIn;

      return tx.customer.update({
        where: { id },
        data: {
          ...(parsed.status ? { status: parsed.status } : {}),
          ...(parsed.flashSaleEmailOptIn !== undefined
            ? {
                flashSaleEmailOptIn: parsed.flashSaleEmailOptIn,
                ...(turningOffEmail ? { unsubscribedAt: now } : {}),
                ...(turningOnEmail ? { consentAt: now, unsubscribedAt: null } : {}),
              }
            : {}),
          ...(parsed.marketingOptIn !== undefined
            ? {
                marketingOptIn: parsed.marketingOptIn,
                ...(parsed.marketingOptIn ? { consentAt: now } : {}),
              }
            : {}),
          ...(parsed.subscriptionNotes !== undefined
            ? { subscriptionNotes: parsed.subscriptionNotes }
            : {}),
        },
        include: {
          subscriptionLogs: {
            orderBy: { createdAt: "desc" },
            take: 10,
            include: { changedByAdmin: { select: { fullName: true, email: true } } },
          },
        },
      });
    });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "CUSTOMER_UPDATED",
      entityType: "Customer",
      entityId: id,
      summary: `Updated customer ${existing.customerCode} (status=${updated.status}, flashEmail=${updated.flashSaleEmailOptIn})`,
      beforeJson: {
        status: existing.status,
        flashSaleEmailOptIn: existing.flashSaleEmailOptIn,
        marketingOptIn: existing.marketingOptIn,
      },
      afterJson: {
        status: updated.status,
        flashSaleEmailOptIn: updated.flashSaleEmailOptIn,
        marketingOptIn: updated.marketingOptIn,
      },
    });

    return ok({ customer: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

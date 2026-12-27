import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { flashSaleSchema } from "@/lib/validators";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";
import { AppError, NotFoundError } from "@/lib/errors";

const patchFlashSaleSchema = flashSaleSchema.partial().extend({
  removeItemIds: z.array(z.string().uuid()).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.FLASH_SALES_MANAGE);
    const { id } = await context.params;
    const parsed = patchFlashSaleSchema.parse(await req.json());

    const existing = await prisma.flashSale.findUnique({
      where: { id },
      select: { id: true, name: true, startAt: true, endAt: true },
    });
    if (!existing) throw new NotFoundError("Flash sale campaign not found");

    const nextStart = parsed.startAt ? new Date(parsed.startAt) : existing.startAt;
    const nextEnd = parsed.endAt ? new Date(parsed.endAt) : existing.endAt;
    if (nextEnd <= nextStart) {
      throw new AppError("End date/time must be after start date/time.");
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (parsed.removeItemIds?.length) {
        const toRemove = await tx.flashSaleItem.findMany({
          where: { id: { in: parsed.removeItemIds }, flashSaleId: id },
          select: { id: true, soldQuantity: true, reservedQuantity: true },
        });
        for (const item of toRemove) {
          if (item.soldQuantity > 0 || item.reservedQuantity > 0) {
            await tx.flashSaleItem.update({
              where: { id: item.id },
              data: { isActive: false },
            });
          } else {
            await tx.flashSaleItem.delete({ where: { id: item.id } });
          }
        }
      }

      if (parsed.items?.length) {
        for (const [idx, item] of parsed.items.entries()) {
          const variantKey = item.variantId ?? "";
          await tx.flashSaleItem.upsert({
            where: {
              flashSaleId_productId_variantKey: {
                flashSaleId: id,
                productId: item.productId,
                variantKey,
              },
            },
            update: {
              flashPrice: item.flashPrice,
              memberFlashPrice: item.memberFlashPrice ?? null,
              maxQuantity: item.maxQuantity,
              perCustomerLimit: item.perCustomerLimit ?? null,
              isActive: item.isActive ?? true,
            },
            create: {
              flashSaleId: id,
              productId: item.productId,
              variantId: item.variantId ?? null,
              variantKey,
              flashPrice: item.flashPrice,
              memberFlashPrice: item.memberFlashPrice ?? null,
              maxQuantity: item.maxQuantity,
              perCustomerLimit: item.perCustomerLimit ?? null,
              isActive: item.isActive ?? true,
              displayOrder: idx,
            },
          });
        }
      }

      return tx.flashSale.update({
        where: { id },
        data: {
          ...(parsed.name ? { name: parsed.name } : {}),
          ...(parsed.description !== undefined ? { description: parsed.description } : {}),
          ...(parsed.startAt ? { startAt: nextStart } : {}),
          ...(parsed.endAt ? { endAt: nextEnd } : {}),
          ...(parsed.status ? { status: parsed.status } : {}),
          ...(parsed.membersOnly !== undefined ? { membersOnly: parsed.membersOnly } : {}),
          ...(parsed.stackWithMember !== undefined ? { stackWithMember: parsed.stackWithMember } : {}),
        },
        include: {
          items: {
            orderBy: { displayOrder: "asc" },
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  productCode: true,
                  regularPrice: true,
                  memberPrice: true,
                  images: { take: 1, orderBy: { isPrimary: "desc" } },
                },
              },
            },
          },
        },
      });
    });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "FLASH_SALE_UPDATED",
      entityType: "FlashSale",
      entityId: id,
      summary: `Updated flash sale "${updated.name}" (${parsed.items?.length ?? 0} item(s) upserted, status=${updated.status})`,
    });
    return ok({ flashSale: updated });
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
    const admin = await requireAdmin(PERMISSIONS.FLASH_SALES_MANAGE);
    const { id } = await context.params;
    await prisma.flashSale.update({
      where: { id },
      data: { status: "DISABLED" },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "FLASH_SALE_DISABLED",
      entityType: "FlashSale",
      entityId: id,
      summary: "Disabled flash sale campaign",
    });
    return ok({ disabled: true });
  } catch (err) {
    return handleApiError(err);
  }
}

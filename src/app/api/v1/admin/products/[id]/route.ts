import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { productSchema } from "@/lib/validators";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { NotFoundError } from "@/lib/errors";
import { recordAuditLog } from "@/services/audit.service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin(PERMISSIONS.PRODUCTS_VIEW);
    const { id } = await context.params;
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        images: { orderBy: { displayOrder: "asc" } },
        inventories: true,
        priceHistory: { orderBy: { createdAt: "desc" }, take: 20 },
      },
    });
    if (!product) throw new NotFoundError("Product not found");
    return ok({ product });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.PRODUCTS_MANAGE);
    const { id } = await context.params;
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Product not found");

    const parsed = productSchema.partial().parse(await req.json());

    const updated = await prisma.$transaction(async (tx) => {
      const priceChanged =
        (parsed.mrp !== undefined && parsed.mrp !== Number(existing.mrp)) ||
        (parsed.regularPrice !== undefined &&
          parsed.regularPrice !== Number(existing.regularPrice)) ||
        (parsed.memberPrice !== undefined &&
          parsed.memberPrice !== Number(existing.memberPrice));

      if (priceChanged) {
        await tx.productPriceHistory.create({
          data: {
            productId: id,
            previousMrp: existing.mrp,
            newMrp: parsed.mrp ?? existing.mrp,
            previousRegular: existing.regularPrice,
            newRegular: parsed.regularPrice ?? existing.regularPrice,
            previousMember: existing.memberPrice,
            newMember: parsed.memberPrice ?? existing.memberPrice,
            reason: "Admin product update",
            changedById: admin.id,
          },
        });
      }

      if (parsed.images) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        await tx.productImage.createMany({
          data: parsed.images.map((img, i) => ({
            productId: id,
            url: img.url,
            altText: img.altText ?? existing.name,
            isPrimary: i === 0 ? true : img.isPrimary,
            displayOrder: img.displayOrder ?? i,
          })),
        });
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(parsed.name ? { name: parsed.name } : {}),
          ...(parsed.categoryId ? { categoryId: parsed.categoryId } : {}),
          ...(parsed.shortDescription !== undefined
            ? { shortDescription: parsed.shortDescription }
            : {}),
          ...(parsed.description ? { description: parsed.description } : {}),
          ...(parsed.specifications !== undefined
            ? {
                specifications: parsed.specifications as Prisma.InputJsonValue,
              }
            : {}),
          ...(parsed.brand !== undefined ? { brand: parsed.brand } : {}),
          ...(parsed.mrp !== undefined ? { mrp: parsed.mrp } : {}),
          ...(parsed.regularPrice !== undefined
            ? { regularPrice: parsed.regularPrice }
            : {}),
          ...(parsed.memberPrice !== undefined
            ? { memberPrice: parsed.memberPrice }
            : {}),
          ...(parsed.costPrice !== undefined
            ? { costPrice: parsed.costPrice }
            : {}),
          ...(parsed.weightGrams !== undefined
            ? { weightGrams: parsed.weightGrams }
            : {}),
          ...(parsed.trackInventory !== undefined
            ? { trackInventory: parsed.trackInventory }
            : {}),
          ...(parsed.status ? { status: parsed.status } : {}),
          ...(parsed.isFeatured !== undefined
            ? { isFeatured: parsed.isFeatured }
            : {}),
          ...(parsed.isBestSeller !== undefined
            ? { isBestSeller: parsed.isBestSeller }
            : {}),
          ...(parsed.isNewArrival !== undefined
            ? { isNewArrival: parsed.isNewArrival }
            : {}),
        },
        include: { images: true, category: true },
      });
    });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "PRODUCT_UPDATED",
      entityType: "Product",
      entityId: id,
      summary: `Updated product ${existing.productCode} (${existing.name})`,
      beforeJson: {
        regularPrice: Number(existing.regularPrice),
        memberPrice: Number(existing.memberPrice),
        status: existing.status,
      },
      afterJson: {
        regularPrice: Number(updated.regularPrice),
        memberPrice: Number(updated.memberPrice),
        status: updated.status,
      },
    });

    return ok({ product: updated });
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
    const admin = await requireAdmin(PERMISSIONS.PRODUCTS_MANAGE);
    const { id } = await context.params;
    // Soft archive preserves historical OrderItem FK integrity
    const archived = await prisma.product.update({
      where: { id },
      data: { status: "ARCHIVED" },
    });
    await recordAuditLog({
      adminUserId: admin.id,
      action: "PRODUCT_ARCHIVED",
      entityType: "Product",
      entityId: id,
      summary: `Archived product ${archived.productCode}`,
    });
    return ok({ product: archived });
  } catch (err) {
    return handleApiError(err);
  }
}

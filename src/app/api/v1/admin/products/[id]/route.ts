import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, handleApiError } from "@/lib/api-response";
import { productSchema } from "@/lib/validators";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { AppError, NotFoundError } from "@/lib/errors";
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
        images: { orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }] },
        variants: { orderBy: { createdAt: "asc" } },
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
        const hasPrimary = parsed.images.some((x) => x.isPrimary);
        await tx.productImage.deleteMany({ where: { productId: id } });
        if (parsed.images.length > 0) {
          await tx.productImage.createMany({
            data: parsed.images.map((img, i) => ({
              productId: id,
              url: img.url,
              altText: img.altText ?? parsed.name ?? existing.name,
              isPrimary: hasPrimary ? img.isPrimary : i === 0,
              displayOrder: img.displayOrder ?? i,
            })),
          });
        }
      }

      if (parsed.variants) {
        const keepIds: string[] = [];
        for (const v of parsed.variants) {
          if (v.id) {
            keepIds.push(v.id);
            await tx.productVariant.updateMany({
              where: { id: v.id, productId: id },
              data: {
                sku: v.sku.toUpperCase(),
                label: v.label,
                color: v.color || null,
                size: v.size || null,
                mrp: v.mrp ?? null,
                regularPrice: v.regularPrice ?? null,
                memberPrice: v.memberPrice ?? null,
                isActive: v.isActive ?? true,
              },
            });
          } else {
            const createdVariant = await tx.productVariant.create({
              data: {
                productId: id,
                sku: v.sku.toUpperCase(),
                label: v.label,
                color: v.color || null,
                size: v.size || null,
                mrp: v.mrp ?? null,
                regularPrice: v.regularPrice ?? null,
                memberPrice: v.memberPrice ?? null,
                isActive: v.isActive ?? true,
              },
            });
            keepIds.push(createdVariant.id);
          }
        }
        // Soft-deactivate omitted variants to preserve historical order FK integrity
        await tx.productVariant.updateMany({
          where: {
            productId: id,
            ...(keepIds.length > 0 ? { id: { notIn: keepIds } } : {}),
          },
          data: { isActive: false },
        });
      }

      return tx.product.update({
        where: { id },
        data: {
          ...(parsed.productCode ? { productCode: parsed.productCode.toUpperCase() } : {}),
          ...(parsed.sku ? { sku: parsed.sku.toUpperCase() } : {}),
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
          ...(parsed.codEligible !== undefined
            ? { codEligible: parsed.codEligible }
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
        include: {
          images: { orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }] },
          variants: { where: { isActive: true }, orderBy: { createdAt: "asc" } },
          category: true,
        },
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
        codEligible: updated.codEligible,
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
    const permanent =
      new URL(req.url).searchParams.get("permanent") === "true";

    if (permanent) {
      const existing = await prisma.product.findUnique({
        where: { id },
        select: { id: true, productCode: true, name: true },
      });
      if (!existing) throw new NotFoundError("Product not found");

      const [orderItemCount, enquiryCount] = await Promise.all([
        prisma.orderItem.count({ where: { productId: id } }),
        prisma.whatsAppEnquiry.count({ where: { productId: id } }),
      ]);

      if (orderItemCount > 0 || enquiryCount > 0) {
        const parts: string[] = [];
        if (orderItemCount > 0) {
          parts.push(`${orderItemCount} existing order(s)`);
        }
        if (enquiryCount > 0) {
          parts.push(`${enquiryCount} WhatsApp enquiry/enquiries`);
        }
        throw new AppError(
          `Cannot permanently delete "${existing.name}" because it is linked to ${parts.join(" and ")}. Please Archive it instead to preserve history.`,
          409,
          "PRODUCT_HAS_REFERENCES"
        );
      }

      await prisma.product.delete({ where: { id } });
      await recordAuditLog({
        adminUserId: admin.id,
        action: "PRODUCT_DELETED_PERMANENTLY",
        entityType: "Product",
        entityId: id,
        summary: `Permanently deleted product ${existing.productCode} (${existing.name})`,
      });
      return ok({ deleted: true, id, productCode: existing.productCode });
    }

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

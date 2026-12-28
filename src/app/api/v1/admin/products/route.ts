import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError, getPagination } from "@/lib/api-response";
import { productSchema } from "@/lib/validators";
import { slugify } from "@/lib/utils";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { getDefaultLocationId } from "@/services/inventory.service";
import { recordAuditLog } from "@/services/audit.service";

export async function GET(req: Request) {
  try {
    await requireAdmin(PERMISSIONS.PRODUCTS_VIEW);
    const sp = new URL(req.url).searchParams;
    const { page, limit, skip } = getPagination(sp);
    const q = sp.get("q")?.trim();
    const status = sp.get("status")?.trim();

    const where: Prisma.ProductWhereInput = {
      ...(status && status !== "ALL"
        ? { status: status as "DRAFT" | "PUBLISHED" | "ARCHIVED" }
        : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { productCode: { contains: q, mode: "insensitive" } },
              { sku: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          images: { orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }] },
          variants: { where: { isActive: true }, orderBy: { createdAt: "asc" } },
          inventories: {
            select: { quantityOnHand: true, quantityReserved: true, reorderLevel: true },
          },
        },
      }),
      prisma.product.count({ where }),
    ]);

    return ok({ products }, 200, {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.PRODUCTS_MANAGE);
    const parsed = productSchema.parse(await req.json());
    const slug = parsed.slug ? slugify(parsed.slug) : `${slugify(parsed.name)}-${parsed.productCode.toLowerCase()}`;

    const product = await prisma.$transaction(async (tx) => {
      const locationId = await getDefaultLocationId(tx);
      const createdProd = await tx.product.create({
        data: {
          productCode: parsed.productCode.toUpperCase(),
          sku: parsed.sku.toUpperCase(),
          categoryId: parsed.categoryId,
          name: parsed.name,
          slug,
          shortDescription: parsed.shortDescription ?? null,
          description: parsed.description,
          specifications: parsed.specifications as Prisma.InputJsonValue | undefined,
          brand: parsed.brand ?? null,
          mrp: parsed.mrp,
          regularPrice: parsed.regularPrice,
          memberPrice: parsed.memberPrice,
          costPrice: parsed.costPrice ?? null,
          weightGrams: parsed.weightGrams ?? null,
          gstRatePercent: parsed.gstRatePercent,
          trackInventory: parsed.trackInventory,
          codEligible: parsed.codEligible,
          status: parsed.status,
          isFeatured: parsed.isFeatured,
          isBestSeller: parsed.isBestSeller,
          isNewArrival: parsed.isNewArrival,
          metaTitle: parsed.metaTitle ?? null,
          metaDescription: parsed.metaDescription ?? null,
          images: parsed.images?.length
            ? {
                create: parsed.images.map((img, i) => {
                  const hasPrimary = parsed.images!.some((x) => x.isPrimary);
                  return {
                    url: img.url,
                    altText: img.altText ?? parsed.name,
                    isPrimary: hasPrimary ? img.isPrimary : i === 0,
                    displayOrder: img.displayOrder ?? i,
                  };
                }),
              }
            : undefined,
          variants: parsed.variants?.length
            ? {
                create: parsed.variants.map((v) => ({
                  sku: v.sku.toUpperCase(),
                  label: v.label,
                  color: v.color || null,
                  size: v.size || null,
                  mrp: v.mrp ?? null,
                  regularPrice: v.regularPrice ?? null,
                  memberPrice: v.memberPrice ?? null,
                  isActive: v.isActive ?? true,
                })),
              }
            : undefined,
        },
        include: { images: true, variants: true, category: true },
      });

      await tx.inventory.create({
        data: {
          productId: createdProd.id,
          variantKey: "",
          locationId,
          quantityOnHand: parsed.initialStock,
          quantityReserved: 0,
          reorderLevel: parsed.reorderLevel,
        },
      });

      if (parsed.initialStock > 0) {
        await tx.stockMovement.create({
          data: {
            productId: createdProd.id,
            locationId,
            movementType: "OPENING",
            quantityDelta: parsed.initialStock,
            balanceAfter: parsed.initialStock,
            referenceType: "PRODUCT_CREATE",
            referenceId: createdProd.id,
            reason: "Opening stock entered on product creation",
            performedById: admin.id,
          },
        });
      }

      await tx.productPriceHistory.create({
        data: {
          productId: createdProd.id,
          newMrp: parsed.mrp,
          newRegular: parsed.regularPrice,
          newMember: parsed.memberPrice,
          reason: "Initial product pricing",
          changedById: admin.id,
        },
      });

      return createdProd;
    });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "PRODUCT_CREATED",
      entityType: "Product",
      entityId: product.id,
      summary: `Created product ${product.productCode} - ${product.name}`,
      afterJson: { productCode: product.productCode, regularPrice: parsed.regularPrice, memberPrice: parsed.memberPrice },
    });

    return created({ product });
  } catch (err) {
    return handleApiError(err);
  }
}

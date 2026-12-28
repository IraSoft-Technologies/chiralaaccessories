import { cache } from "react";
import { prisma, isDatabaseConnectionError } from "@/lib/prisma";
import {
  PREVIEW_BANNERS,
  PREVIEW_CATEGORIES,
  PREVIEW_MEMBERSHIP_PLANS,
  PREVIEW_PRODUCTS,
  type StorefrontBannerDTO,
  type StorefrontCategoryDTO,
  type StorefrontMembershipPlanDTO,
  type StorefrontProductDTO,
} from "@/lib/preview-data";
import { calculateEffectivePrice } from "./pricing.service";

function mapProductToDTO(
  p: {
    id: string;
    productCode: string;
    sku: string;
    name: string;
    slug: string;
    shortDescription: string | null;
    description: string;
    specifications: unknown;
    brand: string | null;
    mrp: unknown;
    regularPrice: unknown;
    memberPrice: unknown;
    trackInventory: boolean;
    codEligible?: boolean;
    isFeatured: boolean;
    isBestSeller: boolean;
    isNewArrival: boolean;
    category: { id: string; name: string; slug: string };
    images: { id: string; url: string; altText: string | null }[];
    variants?: {
      id: string;
      sku: string;
      label: string;
      color: string | null;
      size: string | null;
      mrp: unknown;
      regularPrice: unknown;
      memberPrice: unknown;
    }[];
    inventories: { quantityOnHand: number; quantityReserved: number; reorderLevel: number }[];
    flashSaleItems: {
      id: string;
      flashSaleId: string;
      flashPrice: unknown;
      memberFlashPrice: unknown;
      maxQuantity: number;
      reservedQuantity: number;
      soldQuantity: number;
      perCustomerLimit: number | null;
      flashSale: {
        name: string;
        startAt: Date;
        endAt: Date;
        stackWithMember: boolean;
        membersOnly: boolean;
      };
    }[];
  },
  now: Date
): StorefrontProductDTO {
  const onHand = p.inventories.reduce((acc, i) => acc + i.quantityOnHand, 0);
  const reserved = p.inventories.reduce((acc, i) => acc + i.quantityReserved, 0);
  const availableStock = p.trackInventory ? Math.max(0, onHand - reserved) : 999;
  const reorderLevel = p.inventories[0]?.reorderLevel ?? 5;

  const activeFlash = p.flashSaleItems[0] ?? null;
  const pricing = calculateEffectivePrice({
    product: {
      mrp: Number(p.mrp),
      regularPrice: Number(p.regularPrice),
      memberPrice: Number(p.memberPrice),
    },
    membership: null,
    flashSaleItem: activeFlash
      ? {
          id: activeFlash.id,
          flashSaleId: activeFlash.flashSaleId,
          flashSaleName: activeFlash.flashSale.name,
          flashPrice: Number(activeFlash.flashPrice),
          memberFlashPrice: activeFlash.memberFlashPrice
            ? Number(activeFlash.memberFlashPrice)
            : null,
          maxQuantity: activeFlash.maxQuantity,
          reservedQuantity: activeFlash.reservedQuantity,
          soldQuantity: activeFlash.soldQuantity,
          perCustomerLimit: activeFlash.perCustomerLimit,
          stackWithMember: activeFlash.flashSale.stackWithMember,
          membersOnly: activeFlash.flashSale.membersOnly,
          startAt: activeFlash.flashSale.startAt,
          endAt: activeFlash.flashSale.endAt,
        }
      : null,
    now,
  });

  return {
    id: p.id,
    productCode: p.productCode,
    sku: p.sku,
    name: p.name,
    slug: p.slug,
    shortDescription: p.shortDescription,
    description: p.description,
    specifications:
      p.specifications && typeof p.specifications === "object"
        ? (p.specifications as Record<string, string>)
        : null,
    brand: p.brand,
    category: p.category,
    imageUrl: p.images[0]?.url || "/images/handbag-tan.jpg",
    images: p.images.length
      ? p.images
      : [{ id: "fallback", url: "/images/handbag-tan.jpg", altText: p.name }],
    variants: (p.variants ?? []).map((v) => ({
      id: v.id,
      sku: v.sku,
      label: v.label,
      color: v.color,
      size: v.size,
      mrp: v.mrp !== null && v.mrp !== undefined ? Number(v.mrp) : null,
      regularPrice:
        v.regularPrice !== null && v.regularPrice !== undefined
          ? Number(v.regularPrice)
          : null,
      memberPrice:
        v.memberPrice !== null && v.memberPrice !== undefined
          ? Number(v.memberPrice)
          : null,
    })),
    mrp: Number(p.mrp),
    regularPrice: Number(p.regularPrice),
    memberPrice: Number(p.memberPrice),
    flashPrice: pricing.flashPrice,
    flashSaleName: pricing.flashSaleName,
    flashSaleEndAt: pricing.flashSaleEndAt?.toISOString() ?? null,
    flashRemainingQty: pricing.flashRemainingQty,
    availableStock,
    trackInventory: p.trackInventory,
    codEligible: p.codEligible ?? true,
    reorderLevel,
    isFeatured: p.isFeatured,
    isBestSeller: p.isBestSeller,
    isNewArrival: p.isNewArrival,
  };
}

export async function getHomepageData(): Promise<{
  isPreviewMode: boolean;
  announcement: string;
  banners: StorefrontBannerDTO[];
  categories: StorefrontCategoryDTO[];
  flashProducts: StorefrontProductDTO[];
  newArrivals: StorefrontProductDTO[];
  featuredProducts: StorefrontProductDTO[];
  bestSellers: StorefrontProductDTO[];
  membershipPlans: StorefrontMembershipPlanDTO[];
}> {
  const now = new Date();
  try {
    const [promo, banners, categories, products, plans] = await Promise.all([
      prisma.promotion.findFirst({
        where: { isActive: true, isAnnouncement: true },
        orderBy: { displayOrder: "asc" },
      }),
      prisma.homepageBanner.findMany({
        where: { isActive: true },
        orderBy: { displayOrder: "asc" },
      }),
      prisma.category.findMany({
        where: { isActive: true, parentId: null },
        orderBy: { displayOrder: "asc" },
        include: { _count: { select: { products: { where: { status: "PUBLISHED" } } } } },
        take: 8,
      }),
      prisma.product.findMany({
        where: { status: "PUBLISHED" },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          images: { orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }] },
          inventories: {
            select: { quantityOnHand: true, quantityReserved: true, reorderLevel: true },
          },
          flashSaleItems: {
            where: {
              isActive: true,
              flashSale: {
                status: "ACTIVE",
                startAt: { lte: now },
                endAt: { gt: now },
              },
            },
            include: { flashSale: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.membershipPlan.findMany({
        where: { isActive: true },
        orderBy: { displayOrder: "asc" },
        include: { benefits: { orderBy: { displayOrder: "asc" } } },
      }),
    ]);

    const mapped = products.map((p) => mapProductToDTO(p, now));

    return {
      isPreviewMode: false,
      announcement:
        promo?.message ||
        "Free Local Delivery in Chirala on orders above ₹499 • Nationwide Shipping Across India",
      banners: banners.length
        ? banners.map((b) => ({
            id: b.id,
            title: b.title,
            subtitle: b.subtitle,
            imageUrl: b.imageUrl,
            ctaLabel: b.ctaLabel,
            ctaUrl: b.ctaUrl,
            placement: b.placement,
          }))
        : PREVIEW_BANNERS,
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        imageUrl: c.imageUrl,
        productCount: c._count.products,
      })),
      flashProducts: mapped.filter((p) => p.flashPrice !== null).slice(0, 8),
      newArrivals: mapped.filter((p) => p.isNewArrival).slice(0, 8),
      featuredProducts: mapped.filter((p) => p.isFeatured).slice(0, 8),
      bestSellers: mapped.filter((p) => p.isBestSeller).slice(0, 8),
      membershipPlans: plans.map((pl) => ({
        id: pl.id,
        code: pl.code,
        name: pl.name,
        slug: pl.slug,
        description: pl.description,
        fee: Number(pl.fee),
        validityDays: pl.validityDays,
        isPopular: pl.isPopular,
        freeLocalDelivery: pl.freeLocalDelivery,
        flashSaleEarlyAccess: pl.flashSaleEarlyAccess,
        benefits: pl.benefits.map((b) => b.label),
      })),
    };
  } catch (err) {
    if (!isDatabaseConnectionError(err)) {
      console.error("Error loading homepage data:", err);
    }
    return {
      isPreviewMode: true,
      announcement:
        "Preview Mode (connect PostgreSQL & run prisma:seed for live data) • Free Local Delivery in Chirala above ₹499",
      banners: PREVIEW_BANNERS,
      categories: PREVIEW_CATEGORIES,
      flashProducts: PREVIEW_PRODUCTS.filter((p) => p.flashPrice !== null),
      newArrivals: PREVIEW_PRODUCTS.filter((p) => p.isNewArrival).slice(0, 8),
      featuredProducts: PREVIEW_PRODUCTS.filter((p) => p.isFeatured).slice(0, 8),
      bestSellers: PREVIEW_PRODUCTS.filter((p) => p.isBestSeller).slice(0, 8),
      membershipPlans: PREVIEW_MEMBERSHIP_PLANS,
    };
  }
}

export async function getCatalogProducts(filters: {
  q?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort?: string;
}): Promise<{
  isPreviewMode: boolean;
  products: StorefrontProductDTO[];
  categories: StorefrontCategoryDTO[];
}> {
  const now = new Date();
  try {
    const [categories, rawProducts] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: { displayOrder: "asc" },
        include: { _count: { select: { products: { where: { status: "PUBLISHED" } } } } },
      }),
      prisma.product.findMany({
        where: {
          status: "PUBLISHED",
          ...(filters.q
            ? {
                OR: [
                  { name: { contains: filters.q, mode: "insensitive" } },
                  { productCode: { contains: filters.q, mode: "insensitive" } },
                  { sku: { contains: filters.q, mode: "insensitive" } },
                  { description: { contains: filters.q, mode: "insensitive" } },
                ],
              }
            : {}),
          ...(filters.category
            ? { category: { slug: filters.category } }
            : {}),
          ...(filters.minPrice !== undefined || filters.maxPrice !== undefined
            ? {
                regularPrice: {
                  ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
                  ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
                },
              }
            : {}),
        },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          images: { orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }] },
          inventories: {
            select: { quantityOnHand: true, quantityReserved: true, reorderLevel: true },
          },
          flashSaleItems: {
            where: {
              isActive: true,
              flashSale: {
                status: "ACTIVE",
                startAt: { lte: now },
                endAt: { gt: now },
              },
            },
            include: { flashSale: true },
          },
        },
        orderBy:
          filters.sort === "price_asc"
            ? { regularPrice: "asc" }
            : filters.sort === "price_desc"
              ? { regularPrice: "desc" }
              : filters.sort === "popular"
                ? [{ isBestSeller: "desc" }, { createdAt: "desc" }]
                : { createdAt: "desc" },
      }),
    ]);

    let mapped = rawProducts.map((p) => mapProductToDTO(p, now));
    if (filters.inStock) {
      mapped = mapped.filter((p) => p.availableStock > 0);
    }

    return {
      isPreviewMode: false,
      products: mapped,
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        imageUrl: c.imageUrl,
        productCount: c._count.products,
      })),
    };
  } catch {
    let list = [...PREVIEW_PRODUCTS];
    if (filters.q) {
      const needle = filters.q.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(needle) ||
          p.productCode.toLowerCase().includes(needle) ||
          p.description.toLowerCase().includes(needle)
      );
    }
    if (filters.category) {
      list = list.filter((p) => p.category.slug === filters.category);
    }
    if (filters.minPrice !== undefined) {
      list = list.filter((p) => p.regularPrice >= filters.minPrice!);
    }
    if (filters.maxPrice !== undefined) {
      list = list.filter((p) => p.regularPrice <= filters.maxPrice!);
    }
    if (filters.inStock) {
      list = list.filter((p) => p.availableStock > 0);
    }
    if (filters.sort === "price_asc") {
      list.sort((a, b) => a.regularPrice - b.regularPrice);
    } else if (filters.sort === "price_desc") {
      list.sort((a, b) => b.regularPrice - a.regularPrice);
    } else if (filters.sort === "popular") {
      list.sort((a, b) => Number(b.isBestSeller) - Number(a.isBestSeller));
    }
    return {
      isPreviewMode: true,
      products: list,
      categories: PREVIEW_CATEGORIES,
    };
  }
}

export const getProductBySlug = cache(async function getProductBySlug(slug: string): Promise<{
  isPreviewMode: boolean;
  product: StorefrontProductDTO | null;
  related: StorefrontProductDTO[];
}> {
  const now = new Date();
  try {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }] },
        variants: { where: { isActive: true }, orderBy: { createdAt: "asc" } },
        inventories: {
          select: { quantityOnHand: true, quantityReserved: true, reorderLevel: true },
        },
        flashSaleItems: {
          where: {
            isActive: true,
            flashSale: {
              status: "ACTIVE",
              startAt: { lte: now },
              endAt: { gt: now },
            },
          },
          include: { flashSale: true },
        },
      },
    });
    if (!product || product.status !== "PUBLISHED") {
      return { isPreviewMode: false, product: null, related: [] };
    }
    const relatedRaw = await prisma.product.findMany({
      where: {
        status: "PUBLISHED",
        categoryId: product.categoryId,
        id: { not: product.id },
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        images: { orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }] },
        inventories: {
          select: { quantityOnHand: true, quantityReserved: true, reorderLevel: true },
        },
        flashSaleItems: {
          where: {
            isActive: true,
            flashSale: {
              status: "ACTIVE",
              startAt: { lte: now },
              endAt: { gt: now },
            },
          },
          include: { flashSale: true },
        },
      },
      take: 4,
    });

    return {
      isPreviewMode: false,
      product: mapProductToDTO(product, now),
      related: relatedRaw.map((p) => mapProductToDTO(p, now)),
    };
  } catch {
    const found = PREVIEW_PRODUCTS.find((p) => p.slug === slug) ?? null;
    const related = found
      ? PREVIEW_PRODUCTS.filter(
          (p) => p.category.slug === found.category.slug && p.id !== found.id
        ).slice(0, 4)
      : [];
    return { isPreviewMode: true, product: found, related };
  }
});

export async function getMembershipPlansPublic(): Promise<{
  isPreviewMode: boolean;
  plans: StorefrontMembershipPlanDTO[];
}> {
  try {
    const plans = await prisma.membershipPlan.findMany({
      where: { isActive: true },
      orderBy: { displayOrder: "asc" },
      include: { benefits: { orderBy: { displayOrder: "asc" } } },
    });
    return {
      isPreviewMode: false,
      plans: plans.map((pl) => ({
        id: pl.id,
        code: pl.code,
        name: pl.name,
        slug: pl.slug,
        description: pl.description,
        fee: Number(pl.fee),
        validityDays: pl.validityDays,
        isPopular: pl.isPopular,
        freeLocalDelivery: pl.freeLocalDelivery,
        flashSaleEarlyAccess: pl.flashSaleEarlyAccess,
        benefits: pl.benefits.map((b) => b.label),
      })),
    };
  } catch {
    return { isPreviewMode: true, plans: PREVIEW_MEMBERSHIP_PLANS };
  }
}

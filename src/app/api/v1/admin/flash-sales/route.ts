import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/constants";
import { ok, created, handleApiError } from "@/lib/api-response";
import { flashSaleSchema } from "@/lib/validators";
import { slugify } from "@/lib/utils";
import { assertSameOrigin, csrfForbiddenResponse } from "@/lib/csrf";
import { recordAuditLog } from "@/services/audit.service";
import { AppError } from "@/lib/errors";

export async function GET() {
  try {
    await requireAdmin(PERMISSIONS.FLASH_SALES_MANAGE);
    const flashSales = await prisma.flashSale.findMany({
      orderBy: { createdAt: "desc" },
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
    return ok({ flashSales });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return csrfForbiddenResponse();
  try {
    const admin = await requireAdmin(PERMISSIONS.FLASH_SALES_MANAGE);
    const parsed = flashSaleSchema.parse(await req.json());
    const startAt = new Date(parsed.startAt);
    const endAt = new Date(parsed.endAt);
    if (endAt <= startAt) {
      throw new AppError("End date/time must be after start date/time.");
    }

    const flashSale = await prisma.flashSale.create({
      data: {
        name: parsed.name,
        slug: parsed.slug
          ? slugify(parsed.slug)
          : `${slugify(parsed.name)}-${Date.now().toString(36)}`,
        description: parsed.description ?? null,
        bannerUrl: parsed.bannerUrl ?? null,
        startAt,
        endAt,
        status: parsed.status,
        membersOnly: parsed.membersOnly,
        stackWithMember: parsed.stackWithMember,
        createdById: admin.id,
        items: parsed.items?.length
          ? {
              create: parsed.items.map((item, idx) => ({
                productId: item.productId,
                variantId: item.variantId ?? null,
                variantKey: item.variantId ?? "",
                flashPrice: item.flashPrice,
                memberFlashPrice: item.memberFlashPrice ?? null,
                maxQuantity: item.maxQuantity,
                perCustomerLimit: item.perCustomerLimit ?? null,
                isActive: item.isActive,
                displayOrder: idx,
              })),
            }
          : undefined,
      },
      include: { items: { include: { product: true } } },
    });

    await recordAuditLog({
      adminUserId: admin.id,
      action: "FLASH_SALE_CREATED",
      entityType: "FlashSale",
      entityId: flashSale.id,
      summary: `Created flash sale "${flashSale.name}" with ${flashSale.items.length} item(s)`,
    });

    return created({ flashSale });
  } catch (err) {
    return handleApiError(err);
  }
}

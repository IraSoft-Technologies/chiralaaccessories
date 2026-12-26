import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/api-response";
import { PREVIEW_PRODUCTS } from "@/lib/preview-data";

export async function GET() {
  const now = new Date();
  try {
    const campaigns = await prisma.flashSale.findMany({
      where: {
        status: { in: ["ACTIVE", "SCHEDULED"] },
        endAt: { gt: now },
      },
      orderBy: { startAt: "asc" },
      include: {
        items: {
          where: { isActive: true },
          orderBy: { displayOrder: "asc" },
          include: {
            product: {
              include: {
                images: { orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }], take: 1 },
                inventories: { select: { quantityOnHand: true, quantityReserved: true } },
              },
            },
          },
        },
      },
    });
    return ok({ campaigns, isPreviewMode: false });
  } catch {
    const previewItems = PREVIEW_PRODUCTS.filter((p) => p.flashPrice !== null);
    return ok({
      isPreviewMode: true,
      campaigns: [
        {
          id: "preview-flash-1",
          name: "Today's Flash Drops",
          slug: "todays-flash-drops",
          status: "ACTIVE",
          bannerUrl: "/images/flash-sale-banner.jpg",
          startAt: new Date(Date.now() - 3600_000).toISOString(),
          endAt: previewItems[0]?.flashSaleEndAt || new Date(Date.now() + 9 * 3600_000).toISOString(),
          items: previewItems.map((p) => ({
            id: `fi-${p.id}`,
            flashPrice: p.flashPrice,
            maxQuantity: 10,
            reservedQuantity: 0,
            soldQuantity: Math.max(0, 10 - (p.flashRemainingQty ?? 5)),
            product: p,
          })),
        },
      ],
    });
  }
}

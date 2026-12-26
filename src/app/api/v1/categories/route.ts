import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/api-response";
import { PREVIEW_CATEGORIES } from "@/lib/preview-data";

export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      include: {
        children: { where: { isActive: true }, orderBy: { displayOrder: "asc" } },
        _count: { select: { products: { where: { status: "PUBLISHED" } } } },
      },
    });
    return ok({ categories, isPreviewMode: false });
  } catch {
    return ok({ categories: PREVIEW_CATEGORIES, isPreviewMode: true });
  }
}

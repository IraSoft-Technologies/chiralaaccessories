import { ok, handleApiError, getPagination } from "@/lib/api-response";
import { getCatalogProducts } from "@/services/catalogue.service";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const sp = url.searchParams;
    const { page, limit } = getPagination(sp);

    const minPrice = sp.get("minPrice") ? Number(sp.get("minPrice")) : undefined;
    const maxPrice = sp.get("maxPrice") ? Number(sp.get("maxPrice")) : undefined;

    const result = await getCatalogProducts({
      q: sp.get("q") || undefined,
      category: sp.get("category") || undefined,
      minPrice: Number.isFinite(minPrice) ? minPrice : undefined,
      maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
      inStock: sp.get("inStock") === "true",
      sort: sp.get("sort") || "newest",
    });

    const total = result.products.length;
    const paginated = result.products.slice((page - 1) * limit, page * limit);

    const res = ok(
      { products: paginated, isPreviewMode: result.isPreviewMode },
      200,
      { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
    );
    res.headers.set(
      "Cache-Control",
      "public, max-age=0, s-maxage=30, stale-while-revalidate=120"
    );
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}

import React from "react";
import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import { getCatalogProducts } from "@/services/catalogue.service";
import { StoreHeader } from "@/components/storefront/store-header";
import { StoreFooter } from "@/components/storefront/store-footer";
import { ProductCard } from "@/components/storefront/product-card";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Shop Catalogue",
  description:
    "Browse handbags, leather belts, pure desi cow ghee, toys, jewellery, keychains & home essentials with Regular & Member pricing.",
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const category = typeof sp.category === "string" ? sp.category : undefined;
  const sort = typeof sp.sort === "string" ? sp.sort : "newest";
  const inStock = sp.inStock === "true";
  const minPrice =
    typeof sp.minPrice === "string" && sp.minPrice !== ""
      ? Number(sp.minPrice)
      : undefined;
  const maxPrice =
    typeof sp.maxPrice === "string" && sp.maxPrice !== ""
      ? Number(sp.maxPrice)
      : undefined;

  const { products, categories, isPreviewMode } = await getCatalogProducts({
    q,
    category,
    minPrice: Number.isFinite(minPrice) ? minPrice : undefined,
    maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
    inStock,
    sort,
  });

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F5F8]">
      <StoreHeader
        announcement={
          isPreviewMode
            ? "Preview Mode (connect PostgreSQL & run prisma:seed for live data)"
            : undefined
        }
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B58B3F]">
              Product Catalogue
            </p>
            <h1 className="font-display text-3xl font-bold text-[#142B4A] mt-1">
              {category
                ? categories.find((c) => c.slug === category)?.name || "Category"
                : q
                  ? `Search: "${q}"`
                  : "All Products"}
            </h1>
            <p className="text-xs text-[#5C6777] mt-1">
              Showing {products.length} {products.length === 1 ? "product" : "products"} • Both Regular &amp; Member prices displayed
            </p>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-2 mb-6">
          <Link
            href="/products"
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              !category
                ? "bg-[#142B4A] text-white"
                : "bg-white text-[#202936] border border-slate-200 hover:border-[#142B4A]"
            }`}
          >
            All
          </Link>
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/products?category=${encodeURIComponent(cat.slug)}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                category === cat.slug
                  ? "bg-[#142B4A] text-white"
                  : "bg-white text-[#202936] border border-slate-200 hover:border-[#142B4A]"
              }`}
            >
              {cat.name}
            </Link>
          ))}
        </div>

        {/* Filter Bar */}
        <form
          method="GET"
          action="/products"
          className="rounded-2xl bg-white border border-slate-200/80 p-4 mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          {category && <input type="hidden" name="category" value={category} />}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5C6777] mb-1">
              Search Name or Product ID
            </label>
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                name="q"
                defaultValue={q || ""}
                placeholder="e.g. handbag or CA-HB-001"
                className="w-full h-10 rounded-xl border border-slate-200 pl-9 pr-3 text-sm focus:border-[#142B4A] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5C6777] mb-1">
              Min Price (₹)
            </label>
            <input
              type="number"
              name="minPrice"
              min={0}
              defaultValue={minPrice ?? ""}
              placeholder="0"
              className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm focus:border-[#142B4A] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5C6777] mb-1">
              Max Price (₹)
            </label>
            <input
              type="number"
              name="maxPrice"
              min={0}
              defaultValue={maxPrice ?? ""}
              placeholder="5000"
              className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm focus:border-[#142B4A] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#5C6777] mb-1">
              Sort By
            </label>
            <select
              name="sort"
              defaultValue={sort}
              className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm bg-white focus:border-[#142B4A] focus:outline-none"
            >
              <option value="newest">Newest Arrivals</option>
              <option value="popular">Best Sellers</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#202936] cursor-pointer mr-1">
              <input
                type="checkbox"
                name="inStock"
                value="true"
                defaultChecked={inStock}
                className="accent-[#142B4A]"
              />
              In Stock
            </label>
            <button
              type="submit"
              className="flex-1 h-10 rounded-xl bg-[#142B4A] text-white text-xs font-semibold hover:bg-[#1E3E69] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Apply
            </button>
          </div>
        </form>

        {/* Product Grid */}
        {products.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-16 text-center space-y-3">
            <p className="font-display text-2xl font-bold text-[#142B4A]">
              No matching products found
            </p>
            <p className="text-sm text-[#5C6777]">
              Try clearing your filters or searching by a different product name or ID.
            </p>
            <Link
              href="/products"
              className="inline-flex items-center h-10 px-5 rounded-xl bg-[#142B4A] text-white text-sm font-semibold mt-2"
            >
              Reset Filters
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </main>

      <StoreFooter />
    </div>
  );
}

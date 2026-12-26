import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getProductBySlug } from "@/services/catalogue.service";
import { StoreHeader } from "@/components/storefront/store-header";
import { StoreFooter } from "@/components/storefront/store-footer";
import { ProductDetailClient } from "@/components/storefront/product-detail-client";
import { ProductCard } from "@/components/storefront/product-card";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await getProductBySlug(slug);
  if (!product) return { title: "Product Not Found" };
  return {
    title: product.name,
    description: product.shortDescription || product.description.slice(0, 155),
    openGraph: {
      title: `${product.name} | Chirala Accessories`,
      description: product.shortDescription || product.description.slice(0, 155),
      images: [product.imageUrl],
    },
    alternates: { canonical: `/products/${product.slug}` },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { product, related } = await getProductBySlug(slug);
  if (!product) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    description: product.description,
    image: product.images.map((i) => i.url),
    brand: { "@type": "Brand", name: product.brand || "Chirala Accessories" },
    offers: {
      "@type": "Offer",
      priceCurrency: "INR",
      price: product.flashPrice ?? product.regularPrice,
      availability:
        !product.trackInventory || product.availableStock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
    },
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <StoreHeader />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-xs text-[#5C6777] mb-6 overflow-x-auto">
          <Link href="/" className="hover:text-[#142B4A]">Home</Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          <Link href="/products" className="hover:text-[#142B4A]">Shop</Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          <Link
            href={`/products?category=${encodeURIComponent(product.category.slug)}`}
            className="hover:text-[#142B4A] whitespace-nowrap"
          >
            {product.category.name}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          <span className="font-semibold text-[#142B4A] truncate">{product.name}</span>
        </nav>

        <ProductDetailClient product={product} />

        {related.length > 0 && (
          <section className="mt-16 pt-12 border-t border-slate-200">
            <h2 className="font-display text-2xl font-bold text-[#142B4A] mb-6">
              Related Products
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </main>

      <StoreFooter />
    </div>
  );
}

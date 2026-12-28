import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Zap } from "lucide-react";
import { getHomepageData } from "@/services/catalogue.service";
import { StoreHeader } from "@/components/storefront/store-header";
import { StoreFooter } from "@/components/storefront/store-footer";
import { ProductCard } from "@/components/storefront/product-card";
import { CountdownTimer } from "@/components/storefront/countdown-timer";
import { Badge } from "@/components/ui/badge";

export const revalidate = 30;

export const metadata = {
  title: "Flash Sales & Daily Drops",
  description:
    "Limited-quantity daily product drops from Chirala Accessories with live countdown timers and atomic stock reservations.",
};

export default async function FlashSalesPage() {
  const data = await getHomepageData();
  const flashEndAt = data.flashProducts[0]?.flashSaleEndAt ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F5F8]">
      <StoreHeader />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        <div className="relative rounded-3xl overflow-hidden bg-[#142B4A] shadow-lg min-h-56 sm:h-64">
          <Image
            src="/images/flash-sale-banner.jpg"
            alt="Flash Sales"
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0D1E35]/95 via-[#142B4A]/80 to-transparent p-6 sm:p-12 flex flex-col justify-center gap-3">
            <Badge variant="goldSolid" className="self-start">
              <Zap className="h-3.5 w-3.5 fill-[#142B4A]" /> Daily Product Drops
            </Badge>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-white">
              Flash Sale Campaigns
            </h1>
            <p className="text-sm text-slate-200 max-w-lg">
              Every flash deal links directly to our main catalogue SKU so inventory stays 100% synchronized — no duplicate products and zero overselling.
            </p>
            {flashEndAt && (
              <div className="pt-2">
                <CountdownTimer endAt={flashEndAt} />
              </div>
            )}
          </div>
        </div>

        {data.flashProducts.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-16 text-center space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#142B4A]">
              No active flash sale right now
            </h2>
            <p className="text-sm text-[#5C6777]">
              Check back soon for today&apos;s drop or explore our full catalogue.
            </p>
            <Link
              href="/products"
              className="inline-flex items-center h-10 px-6 rounded-xl bg-[#142B4A] text-white text-sm font-semibold mt-2"
            >
              Browse Catalogue
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {data.flashProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </main>

      <StoreFooter />
    </div>
  );
}

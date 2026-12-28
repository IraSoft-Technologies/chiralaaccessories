import React from "react";
import Image from "next/image";
import Link from "next/link";
import { canOptimizeImage } from "@/lib/image-utils";
import {
  ArrowRight,
  Crown,
  Truck,
  ShieldCheck,
  MessageCircle,
  Zap,
  Sparkles,
  Check,
  Tag,
} from "lucide-react";
import { getHomepageData } from "@/services/catalogue.service";
import { StoreHeader } from "@/components/storefront/store-header";
import { StoreFooter } from "@/components/storefront/store-footer";
import { ProductCard } from "@/components/storefront/product-card";
import { CountdownTimer } from "@/components/storefront/countdown-timer";
import { Badge } from "@/components/ui/badge";
import { formatINR } from "@/lib/utils";

export const revalidate = 60;

export default async function HomePage() {
  const data = await getHomepageData();
  const hero = data.banners.find((b) => b.placement === "HERO") ?? data.banners[0];
  const flashBanner =
    data.banners.find((b) => b.placement === "FLASH_SALE") ?? data.banners[1];
  const flashEndAt = data.flashProducts[0]?.flashSaleEndAt ?? null;
  const waNumber = (
    process.env.NEXT_PUBLIC_BUSINESS_WHATSAPP_NUMBER || "916300308778"
  ).replace(/\D/g, "");

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <StoreHeader announcement={data.announcement} />

      <main className="flex-1">
        {/* Hero Banner */}
        <section className="relative overflow-hidden bg-[#142B4A]">
          <div className="absolute inset-0">
            <Image
              src={hero?.imageUrl || "/images/hero-banner.jpg"}
              alt={hero?.title || "Chirala Accessories"}
              fill
              priority
              sizes="100vw"
              unoptimized={!canOptimizeImage(hero?.imageUrl || "/images/hero-banner.jpg")}
              className="object-cover object-center opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0D1E35]/95 via-[#142B4A]/80 to-[#142B4A]/20" />
          </div>

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
            <div className="max-w-xl space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#D6AD62]/20 border border-[#D6AD62]/45 px-3.5 py-1.5 text-xs font-semibold text-[#E8CA8C] backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5" />
                Chirala&apos;s Trusted Retail &amp; Flash Deals Destination
              </div>

              <h1 className="font-display text-3xl sm:text-5xl lg:text-[54px] font-bold text-white leading-[1.08] tracking-tight">
                {hero?.title ||
                  "Curated Everyday Luxury from Chirala to Your Doorstep"}
              </h1>

              <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-lg">
                {hero?.subtitle ||
                  "Handbags, belts, pure desi cow ghee, kids' toys, jewellery & home organizers — with transparent Regular & Member prices visible on every item."}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/products"
                  className="inline-flex items-center gap-2 h-12 px-7 rounded-xl bg-[#D6AD62] text-[#142B4A] font-bold text-sm hover:bg-[#E8CA8C] transition-all shadow-lg shadow-black/20"
                >
                  Shop Catalogue
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/membership"
                  className="inline-flex items-center gap-2 h-12 px-6 rounded-xl bg-white/10 text-white border border-white/25 font-semibold text-sm hover:bg-white/20 backdrop-blur-sm transition-all"
                >
                  <Crown className="h-4 w-4 text-[#D6AD62]" />
                  Member Pricing
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Trust Value Strip */}
        <section className="border-b border-slate-200/80 bg-[#F3F5F8]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {[
              {
                icon: Truck,
                title: "Local & Pan-India Delivery",
                desc: "Same/next-day Chirala & nationwide courier",
              },
              {
                icon: Crown,
                title: "Dual Transparent Pricing",
                desc: "Regular & Member prices side by side",
              },
              {
                icon: ShieldCheck,
                title: "Verified Payments & COD",
                desc: "Razorpay, UPI, Direct UPI & Cash on Delivery",
              },
              {
                icon: MessageCircle,
                title: "WhatsApp Ordering Ready",
                desc: "Instant enquiry button on every product",
              },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center text-[#142B4A] shrink-0 shadow-xs">
                  <item.icon className="h-5 w-5 text-[#B58B3F]" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-[#142B4A]">
                    {item.title}
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#5C6777] mt-0.5">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Shop by Category */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B58B3F]">
                Collections
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B4A] mt-1">
                Shop by Category
              </h2>
            </div>
            <Link
              href="/products"
              className="text-sm font-semibold text-[#142B4A] hover:text-[#B58B3F] inline-flex items-center gap-1"
            >
              View All <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
            {data.categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/products?category=${encodeURIComponent(cat.slug)}`}
                className="group rounded-2xl border border-slate-200/80 bg-white p-3 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(20,43,74,0.08)]"
              >
                <div className="relative aspect-square rounded-xl bg-[#F3F5F8] overflow-hidden mb-3">
                  <Image
                    src={cat.imageUrl || "/images/handbag-tan.jpg"}
                    alt={cat.name}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                    unoptimized={!canOptimizeImage(cat.imageUrl || "/images/handbag-tan.jpg")}
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <p className="text-sm font-bold text-[#142B4A] line-clamp-1">
                  {cat.name}
                </p>
                <p className="text-xs text-[#5C6777] mt-0.5">
                  {cat.productCount} {cat.productCount === 1 ? "item" : "items"}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Flash Sale Section */}
        {data.flashProducts.length > 0 && (
          <section className="bg-[#142B4A] py-14 sm:py-16 relative overflow-hidden">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="rounded-3xl overflow-hidden relative mb-8 border border-[#D6AD62]/30 min-h-48 sm:h-52">
                <Image
                  src={flashBanner?.imageUrl || "/images/flash-sale-banner.jpg"}
                  alt="Flash Sale Banner"
                  fill
                  sizes="100vw"
                  unoptimized={!canOptimizeImage(flashBanner?.imageUrl || "/images/flash-sale-banner.jpg")}
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0D1E35]/95 via-[#142B4A]/80 to-transparent flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 sm:p-10">
                  <div className="space-y-2 max-w-lg">
                    <Badge variant="goldSolid">
                      <Zap className="h-3 w-3 fill-[#142B4A]" />
                      Limited Stock Deals
                    </Badge>
                    <h2 className="font-display text-2xl sm:text-4xl font-bold text-white">
                      Today&apos;s Flash Drops
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-200">
                      Atomic stock reservation prevents overselling — grab your favourite before the countdown hits zero.
                    </p>
                  </div>
                  <div className="flex flex-col items-start sm:items-end gap-3">
                    {flashEndAt && <CountdownTimer endAt={flashEndAt} />}
                    <Link
                      href="/flash-sales"
                      className="text-xs font-bold text-[#E8CA8C] hover:underline inline-flex items-center gap-1"
                    >
                      View all flash deals <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {data.flashProducts.slice(0, 4).map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Featured Products */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B58B3F]">
                Editor&apos;s Picks
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B4A] mt-1">
                Featured Products
              </h2>
            </div>
            <Link
              href="/products?sort=popular"
              className="text-sm font-semibold text-[#142B4A] hover:text-[#B58B3F] inline-flex items-center gap-1"
            >
              Browse All <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {data.featuredProducts.slice(0, 8).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>

        {/* Membership Promotion Banner */}
        <section className="bg-[#F3F5F8] py-14 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl bg-white border border-slate-200/80 p-6 sm:p-10 lg:p-12 shadow-sm">
              <div className="grid lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <Badge variant="gold">
                    <Crown className="h-3.5 w-3.5" />
                    Chirala VIP Membership
                  </Badge>
                  <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#142B4A] leading-tight">
                    Unlock Member Prices on Every Single Order
                  </h2>
                  <p className="text-sm text-[#5C6777] leading-relaxed">
                    Both Regular and Member prices are visible across our entire catalogue. Activate a plan once and automatic member pricing applies right in your cart and checkout.
                  </p>
                  <ul className="space-y-2 text-sm text-[#202936]">
                    {[
                      "Instant savings on handbags, ghee, toys & lifestyle goods",
                      "Free local delivery inside Chirala on Gold & Platinum plans",
                      "Early alerts for daily Flash Drops & member-only coupons",
                    ].map((point) => (
                      <li key={point} className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-[#B58B3F] shrink-0 mt-0.5" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/membership"
                    className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-[#142B4A] text-white font-semibold text-sm hover:bg-[#1E3E69] transition-colors mt-2"
                  >
                    Compare Plans &amp; Join
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>

                <div className="lg:col-span-7 grid sm:grid-cols-3 gap-4">
                  {data.membershipPlans.slice(0, 3).map((plan) => (
                    <div
                      key={plan.id}
                      className={`rounded-2xl p-5 flex flex-col border ${
                        plan.isPopular
                          ? "bg-[#142B4A] text-white border-[#D6AD62] shadow-lg"
                          : "bg-[#F3F5F8] text-[#202936] border-slate-200"
                      }`}
                    >
                      {plan.isPopular && (
                        <span className="self-start rounded-full bg-[#D6AD62] text-[#142B4A] text-[10px] font-extrabold px-2.5 py-0.5 uppercase tracking-wide mb-3">
                          Most Popular
                        </span>
                      )}
                      <h3 className="font-bold text-base">{plan.name}</h3>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-2xl font-extrabold">
                          {formatINR(plan.fee)}
                        </span>
                        <span
                          className={`text-xs ${
                            plan.isPopular ? "text-slate-300" : "text-[#5C6777]"
                          }`}
                        >
                          / {plan.validityDays}d
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-2 leading-relaxed flex-1 ${
                          plan.isPopular ? "text-slate-200" : "text-[#5C6777]"
                        }`}
                      >
                        {plan.description}
                      </p>
                      <Link
                        href="/membership"
                        className={`mt-4 h-9 rounded-xl text-xs font-bold inline-flex items-center justify-center transition-colors ${
                          plan.isPopular
                            ? "bg-[#D6AD62] text-[#142B4A] hover:bg-[#E8CA8C]"
                            : "bg-white text-[#142B4A] border border-slate-200 hover:bg-[#142B4A] hover:text-white"
                        }`}
                      >
                        Select Plan
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* New Arrivals & Best Sellers */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-16">
          <div>
            <div className="flex items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B58B3F]">
                  Just Landed
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B4A] mt-1">
                  New Arrivals
                </h2>
              </div>
              <Link
                href="/products?sort=newest"
                className="text-sm font-semibold text-[#142B4A] hover:text-[#B58B3F] inline-flex items-center gap-1"
              >
                View All <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {data.newArrivals.slice(0, 4).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>

          {/* WhatsApp Ordering Callout */}
          <div className="rounded-3xl bg-gradient-to-r from-[#0F5132] to-[#16A34A] p-8 sm:p-12 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-md">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                <Tag className="h-3.5 w-3.5" /> Prefer chatting first?
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold">
                Order directly on WhatsApp or check out online
              </h2>
              <p className="text-sm text-emerald-50/95 leading-relaxed">
                Every product includes a prefilled WhatsApp enquiry button with its Product ID and link. Our team confirms availability, payment, and local Chirala or courier dispatch quickly.
              </p>
            </div>
            <a
              href={`https://wa.me/${waNumber}?text=${encodeURIComponent("Hello Chirala Accessories! I would like help finding a product.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl bg-white text-[#15803D] font-bold text-sm hover:bg-emerald-50 transition-colors shadow-lg"
            >
              <MessageCircle className="h-5 w-5" />
              Message on WhatsApp
            </a>
          </div>
        </section>
      </main>

      <StoreFooter />
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShoppingBag,
  MessageCircle,
  Crown,
  Zap,
  Share2,
  Heart,
  Minus,
  Plus,
  CheckCircle2,
  ShieldCheck,
  Truck,
} from "lucide-react";
import type { StorefrontProductDTO } from "@/lib/preview-data";
import { buildWhatsAppOrderUrl, discountPercent, formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useAppContext } from "@/components/providers/app-providers";
import { CountdownTimer } from "./countdown-timer";

export function ProductDetailClient({ product }: { product: StorefrontProductDTO }) {
  const router = useRouter();
  const { refreshCartCount, notify, customer } = useAppContext();
  const [selectedImg, setSelectedImg] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    product.variants?.[0]?.id ?? null
  );
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);

  const selectedVariant =
    product.variants?.find((v) => v.id === selectedVariantId) ?? null;

  const isOutOfStock = product.trackInventory && product.availableStock <= 0;
  const maxQty = product.trackInventory ? Math.max(1, product.availableStock) : 20;
  const displayMrp = selectedVariant?.mrp ?? product.mrp;
  const displayRegular = selectedVariant?.regularPrice ?? product.regularPrice;
  const displayMember = selectedVariant?.memberPrice ?? product.memberPrice;
  const activePrice = product.flashPrice ?? displayRegular;
  const offPct = discountPercent(displayMrp, activePrice);
  const memberExtraSavings = Math.max(0, displayRegular - displayMember);

  const addToCart = async (goToCheckout = false) => {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          variantId: selectedVariant?.id ?? null,
          quantity: qty,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(
          json.error?.message || "Connect PostgreSQL to add items to cart.",
          "error"
        );
        return;
      }
      await refreshCartCount();
      if (goToCheckout) {
        router.push("/checkout");
      } else {
        notify(`Added ${qty} × ${product.name} to cart`, "success");
      }
    } catch {
      notify("Unable to update cart.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleWhatsAppEnquiry = async () => {
    const productUrl =
      typeof window !== "undefined"
        ? window.location.href
        : `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/products/${product.slug}`;

    // Best-effort log to DB without blocking WhatsApp launch
    try {
      await fetch("/api/v1/whatsapp/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, quantity: qty }),
      });
    } catch {
      // ignore if DB not yet connected
    }

    const url = buildWhatsAppOrderUrl({
      productName: selectedVariant
        ? `${product.name} (${selectedVariant.label})`
        : product.name,
      productCode: selectedVariant?.sku || product.productCode,
      quantity: qty,
      productUrl,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: product.name, url }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(url);
      notify("Product link copied to clipboard!", "success");
    }
  };

  const handleWishlist = async () => {
    if (!customer) {
      notify("Please sign in to save items to your wishlist.", "info");
      router.push("/login");
      return;
    }
    const res = await fetch("/api/v1/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: product.id }),
    });
    if (res.ok) {
      const json = await res.json();
      notify(
        json.data?.wishlisted ? "Saved to wishlist" : "Removed from wishlist",
        "success"
      );
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-8 lg:gap-12">
      {/* Gallery */}
      <div className="lg:col-span-6 space-y-4">
        <div className="relative aspect-square rounded-3xl bg-[#F3F5F8] border border-slate-200/80 overflow-hidden">
          <img
            src={product.images[selectedImg]?.url || product.imageUrl}
            alt={product.images[selectedImg]?.altText || product.name}
            className="h-full w-full object-cover"
          />
          <div className="absolute top-4 left-4 flex flex-col gap-2">
            {product.flashPrice !== null && (
              <Badge variant="flash">
                <Zap className="h-3 w-3 fill-white" /> Flash Deal
              </Badge>
            )}
            {offPct > 0 && <Badge variant="navy">{offPct}% OFF</Badge>}
          </div>
        </div>
        {product.images.length > 1 && (
          <div className="flex gap-3 overflow-x-auto pb-1">
            {product.images.map((img, i) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setSelectedImg(i)}
                className={`h-20 w-20 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                  selectedImg === i ? "border-[#142B4A]" : "border-transparent"
                }`}
              >
                <img src={img.url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Product Info & Pricing */}
      <div className="lg:col-span-6 space-y-6">
        <div>
          <div className="flex items-center flex-wrap gap-2 text-xs text-[#5C6777]">
            <Link
              href={`/products?category=${encodeURIComponent(product.category.slug)}`}
              className="font-semibold text-[#B58B3F] hover:underline"
            >
              {product.category.name}
            </Link>
            <span>•</span>
            <span className="font-mono font-semibold text-[#142B4A]">
              ID: {product.productCode}
            </span>
            <span>•</span>
            <span className="font-mono">SKU: {selectedVariant?.sku || product.sku}</span>
          </div>

          <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#142B4A] mt-2 leading-tight">
            {product.name}
          </h1>

          {product.shortDescription && (
            <p className="text-sm text-[#5C6777] mt-2 leading-relaxed">
              {product.shortDescription}
            </p>
          )}
        </div>

        {/* Availability */}
        <div className="flex items-center gap-2">
          {isOutOfStock ? (
            <Badge variant="danger">Sold Out</Badge>
          ) : (
            <Badge variant="success">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Available ({product.trackInventory ? `${product.availableStock} in stock` : "In stock"})
            </Badge>
          )}
          {product.brand && <Badge variant="muted">{product.brand}</Badge>}
          {product.codEligible === false ? (
            <Badge variant="warning">Prepaid Only (No COD)</Badge>
          ) : (
            <Badge variant="muted">COD Available</Badge>
          )}
        </div>

        {/* Colour / Variant Selector */}
        {product.variants && product.variants.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#142B4A]">
              Colour / Option:{" "}
              <span className="text-[#8B6722]">{selectedVariant?.label}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((v) => {
                const active = v.id === selectedVariant?.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`h-9 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-all ${
                      active
                        ? "border-[#142B4A] bg-[#142B4A] text-white"
                        : "border-slate-200 bg-white text-[#142B4A] hover:border-[#142B4A]"
                    }`}
                  >
                    {v.color && (
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/60 shadow-xs shrink-0"
                        style={{ backgroundColor: v.color }}
                      />
                    )}
                    <span>{v.label}{v.size ? ` (${v.size})` : ""}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Flash Sale Timer Banner */}
        {product.flashPrice !== null && product.flashSaleEndAt && (
          <div className="rounded-2xl bg-[#142B4A] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-white">
              <p className="text-xs font-bold uppercase tracking-wider text-[#D6AD62] flex items-center gap-1">
                <Zap className="h-3.5 w-3.5 fill-[#D6AD62]" />
                {product.flashSaleName || "Active Flash Sale"}
              </p>
              <p className="text-xs text-slate-300 mt-0.5">
                {product.flashRemainingQty !== null
                  ? `Only ${product.flashRemainingQty} flash unit(s) remaining`
                  : "Limited time offer"}
              </p>
            </div>
            <CountdownTimer endAt={product.flashSaleEndAt} />
          </div>
        )}

        {/* Dual Pricing Card */}
        <div className="rounded-2xl border border-slate-200 bg-[#F3F5F8] p-5 space-y-4">
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-extrabold text-[#142B4A]">
              {formatINR(activePrice)}
            </span>
            {displayMrp > activePrice && (
              <span className="text-base text-slate-400 line-through">
                MRP {formatINR(displayMrp)}
              </span>
            )}
            {offPct > 0 && (
              <Badge variant="goldSolid">{offPct}% OFF</Badge>
            )}
          </div>

          <div className="rounded-xl bg-white border border-[#D6AD62]/50 p-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-[#D6AD62]/20 flex items-center justify-center text-[#8B6722] shrink-0">
                <Crown className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#8B6722]">
                  Member Exclusive Price
                </p>
                <p className="text-xs text-[#5C6777] mt-0.5">
                  Save an extra {formatINR(memberExtraSavings)} with an active membership
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-2xl font-extrabold text-[#142B4A]">
                {formatINR(displayMember)}
              </p>
              <Link
                href="/membership"
                className="text-[11px] font-bold text-[#B58B3F] hover:underline"
              >
                {customer?.activeMembership ? "Active ✓" : "Join Now →"}
              </Link>
            </div>
          </div>

          <p className="text-[11px] text-[#5C6777]">
            Final eligible price is verified securely on the server at checkout. Default policy applies the single best applicable discount (flash vs member) unless stacking is enabled.
          </p>
        </div>

        {/* Quantity & CTA Buttons */}
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white h-12">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="h-full px-3.5 text-[#142B4A] hover:bg-[#F3F5F8] rounded-l-xl cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center font-bold text-sm">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                className="h-full px-3.5 text-[#142B4A] hover:bg-[#F3F5F8] rounded-r-xl cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={isOutOfStock || busy}
              onClick={() => addToCart(false)}
              className="flex-1 h-12 rounded-xl bg-[#142B4A] text-white font-bold text-sm hover:bg-[#1E3E69] inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4" />
              {isOutOfStock ? "Sold Out" : "Add to Cart"}
            </button>

            <button
              type="button"
              onClick={handleWishlist}
              aria-label="Save to wishlist"
              className="h-12 w-12 rounded-xl border border-slate-200 bg-white hover:border-[#142B4A] flex items-center justify-center text-[#142B4A] cursor-pointer"
            >
              <Heart className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share product"
              className="h-12 w-12 rounded-xl border border-slate-200 bg-white hover:border-[#142B4A] flex items-center justify-center text-[#142B4A] cursor-pointer"
            >
              <Share2 className="h-4.5 w-4.5" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <button
              type="button"
              disabled={isOutOfStock || busy}
              onClick={() => addToCart(true)}
              className="h-11 rounded-xl bg-[#D6AD62] text-[#142B4A] font-bold text-sm hover:bg-[#E8CA8C] transition-colors disabled:opacity-50 cursor-pointer"
            >
              Buy Now
            </button>
            <button
              type="button"
              onClick={handleWhatsAppEnquiry}
              className="h-11 rounded-xl bg-[#16A34A] text-white font-bold text-sm hover:bg-[#15803D] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <MessageCircle className="h-4 w-4" />
              Order on WhatsApp
            </button>
          </div>
          <p className="text-[11px] text-[#5C6777]">
            Note: WhatsApp enquiries do not hold or deduct stock until confirmed by our admin team.
          </p>
        </div>

        {/* Description & Specs */}
        <div className="pt-4 border-t border-slate-200 space-y-4">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#142B4A] mb-2">
              Description
            </h2>
            <p className="text-sm text-[#5C6777] leading-relaxed">
              {product.description}
            </p>
          </div>

          {product.specifications && Object.keys(product.specifications).length > 0 && (
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#142B4A] mb-2">
                Specifications
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {Object.entries(product.specifications).map(([k, v]) => (
                  <div
                    key={k}
                    className="rounded-xl bg-[#F3F5F8] px-3.5 py-2.5 flex justify-between gap-3"
                  >
                    <dt className="font-semibold text-[#5C6777]">{k}</dt>
                    <dd className="font-bold text-[#142B4A] text-right">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            <div className="rounded-xl border border-slate-200 p-3 flex items-center gap-2.5 text-xs text-[#202936]">
              <Truck className="h-4 w-4 text-[#B58B3F] shrink-0" />
              <span>Local Chirala delivery &amp; pan-India courier</span>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 flex items-center gap-2.5 text-xs text-[#202936]">
              <ShieldCheck className="h-4 w-4 text-[#B58B3F] shrink-0" />
              <span>
                {product.codEligible === false
                  ? "Prepaid only: Razorpay & UPI payments"
                  : "Secure Razorpay, UPI & COD payments"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

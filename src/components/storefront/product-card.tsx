"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ShoppingBag, MessageCircle, Crown, Zap } from "lucide-react";
import type { StorefrontProductDTO } from "@/lib/preview-data";
import { canOptimizeImage } from "@/lib/image-utils";
import { buildWhatsAppOrderUrl, discountPercent, formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useAppContext } from "@/components/providers/app-providers";

export function ProductCard({ product }: { product: StorefrontProductDTO }) {
  const { refreshCartCount, notify } = useAppContext();
  const [adding, setAdding] = useState(false);

  const isOutOfStock = product.trackInventory && product.availableStock <= 0;
  const isLowStock =
    product.trackInventory &&
    product.availableStock > 0 &&
    product.availableStock <= product.reorderLevel;

  const activePrice = product.flashPrice ?? product.regularPrice;
  const offPct = discountPercent(product.mrp, activePrice);

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (isOutOfStock) return;
    setAdding(true);
    try {
      const res = await fetch("/api/v1/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, quantity: 1 }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(
          json.error?.message || "Connect PostgreSQL to persist shopping cart items.",
          "error"
        );
        return;
      }
      await refreshCartCount();
      notify(`Added "${product.name}" to cart`, "success");
    } catch {
      notify("Unable to update cart right now.", "error");
    } finally {
      setAdding(false);
    }
  };

  const whatsappUrl = buildWhatsAppOrderUrl({
    productName: product.name,
    productCode: product.productCode,
    quantity: 1,
    productUrl: `${
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
    }/products/${product.slug}`,
  });

  return (
    <div className="group flex flex-col rounded-2xl border border-slate-200/80 bg-white overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(20,43,74,0.09)]">
      {/* Studio Image Area */}
      <Link
        href={`/products/${product.slug}`}
        className="relative aspect-square w-full bg-[#F3F5F8] overflow-hidden block"
      >
        <Image
          src={product.imageUrl}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          unoptimized={!canOptimizeImage(product.imageUrl)}
          className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
        />

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 items-start">
          {product.flashPrice !== null && (
            <Badge variant="flash" className="shadow-xs">
              <Zap className="h-3 w-3 fill-white" />
              Flash Deal
            </Badge>
          )}
          {offPct > 0 && (
            <Badge variant="navy">{offPct}% OFF</Badge>
          )}
          {product.codEligible === false && (
            <Badge variant="warning">Prepaid Only</Badge>
          )}
        </div>

        <div className="absolute top-3 right-3">
          {isOutOfStock ? (
            <Badge variant="danger">Sold Out</Badge>
          ) : isLowStock ? (
            <Badge variant="warning">Only {product.availableStock} left</Badge>
          ) : product.flashRemainingQty !== null ? (
            <Badge variant="goldSolid">{product.flashRemainingQty} flash left</Badge>
          ) : null}
        </div>
      </Link>

      {/* Details Body */}
      <div className="flex flex-col flex-1 p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#5C6777]">
          <span className="truncate">{product.category.name}</span>
          <span className="font-mono shrink-0">{product.productCode}</span>
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="mt-1.5 font-semibold text-sm sm:text-[15px] text-[#202936] leading-snug line-clamp-2 hover:text-[#142B4A] transition-colors min-h-[2.6em]"
        >
          {product.name}
        </Link>

        {/* Dual Pricing Block: Regular + Member simultaneously */}
        <div className="mt-3 space-y-2">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-extrabold text-[#142B4A]">
              {formatINR(activePrice)}
            </span>
            {product.mrp > activePrice && (
              <span className="text-xs text-slate-400 line-through">
                {formatINR(product.mrp)}
              </span>
            )}
            {product.flashPrice !== null && (
              <span className="text-[11px] font-semibold text-rose-600">
                Reg {formatINR(product.regularPrice)}
              </span>
            )}
          </div>

          {/* Highlighted Member Exclusive Price Pill */}
          <div className="flex items-center justify-between rounded-xl bg-[#D6AD62]/15 border border-[#D6AD62]/35 px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8B6722]">
              <Crown className="h-3 w-3 text-[#B58B3F]" />
              Member Price
            </span>
            <span className="text-xs font-extrabold text-[#142B4A]">
              {formatINR(product.memberPrice)}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
          <button
            type="button"
            disabled={isOutOfStock || adding}
            onClick={handleAddToCart}
            className="flex-1 h-9 rounded-xl bg-[#142B4A] text-white text-xs font-semibold hover:bg-[#1E3E69] inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            {isOutOfStock ? "Sold Out" : adding ? "Adding…" : "Add to Cart"}
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Order ${product.name} on WhatsApp`}
            className="h-9 w-9 rounded-xl bg-[#16A34A]/10 text-[#15803D] border border-[#16A34A]/25 hover:bg-[#16A34A] hover:text-white inline-flex items-center justify-center transition-colors shrink-0"
            title="Enquire / Order on WhatsApp"
          >
            <MessageCircle className="h-4 w-4" />
          </a>
        </div>
      </div>
    </div>
  );
}

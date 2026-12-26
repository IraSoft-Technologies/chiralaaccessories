"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  ArrowRight,
  Crown,
  Tag,
} from "lucide-react";
import { StoreHeader } from "@/components/storefront/store-header";
import { StoreFooter } from "@/components/storefront/store-footer";
import { formatINR } from "@/lib/utils";
import { useAppContext } from "@/components/providers/app-providers";
import { Badge } from "@/components/ui/badge";

interface CartPayload {
  items: {
    id: string;
    productId: string;
    productCode: string;
    name: string;
    slug: string;
    imageUrl: string;
    quantity: number;
    availableStock: number;
    inStock: boolean;
    lineTotal: number;
    pricing: {
      mrp: number;
      regularPrice: number;
      displayMemberPrice: number;
      finalPrice: number;
      priceType: string;
    };
  }[];
  couponCode: string | null;
  couponDiscount: number;
  couponError?: string | null;
  subtotal: number;
  totalSavings: number;
  estimatedTotal: number;
  isMember: boolean;
}

export default function CartPage() {
  const { refreshCartCount, notify } = useAppContext();
  const [cart, setCart] = useState<CartPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [couponInput, setCouponInput] = useState("");
  const [dbError, setDbError] = useState<string | null>(null);

  const loadCart = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/cart", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setDbError(json.error?.message || "Database unavailable.");
        setCart(null);
      } else {
        setCart(json.data);
        setCouponInput(json.data.couponCode || "");
        setDbError(null);
      }
    } catch {
      setDbError("Unable to load cart.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const updateQty = async (itemId: string, quantity: number) => {
    const res = await fetch("/api/v1/cart/items", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, quantity }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Could not update quantity", "error");
      return;
    }
    await loadCart();
    await refreshCartCount();
  };

  const removeItem = async (itemId: string) => {
    await fetch(`/api/v1/cart/items?itemId=${encodeURIComponent(itemId)}`, {
      method: "DELETE",
    });
    await loadCart();
    await refreshCartCount();
  };

  const applyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/cart/coupon", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponInput.trim() || null }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Invalid coupon", "error");
      return;
    }
    notify(couponInput.trim() ? "Coupon applied!" : "Coupon removed", "success");
    await loadCart();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F5F8]">
      <StoreHeader />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <h1 className="font-display text-3xl font-bold text-[#142B4A] mb-6">
          Shopping Cart
        </h1>

        {loading ? (
          <div className="rounded-2xl bg-white p-12 text-center text-sm text-[#5C6777]">
            Calculating server-verified prices…
          </div>
        ) : dbError ? (
          <div className="rounded-2xl bg-white border border-amber-200 p-10 text-center space-y-3">
            <p className="font-bold text-[#142B4A]">PostgreSQL Not Connected Yet</p>
            <p className="text-sm text-[#5C6777]">{dbError}</p>
            <Link
              href="/products"
              className="inline-flex h-10 px-5 items-center rounded-xl bg-[#142B4A] text-white text-sm font-semibold"
            >
              Continue Browsing
            </Link>
          </div>
        ) : !cart || cart.items.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-16 text-center space-y-4">
            <ShoppingBag className="h-12 w-12 text-slate-300 mx-auto" />
            <h2 className="font-display text-2xl font-bold text-[#142B4A]">
              Your cart is empty
            </h2>
            <p className="text-sm text-[#5C6777]">
              Explore handbags, pure ghee, toys, belts &amp; daily flash sale deals.
            </p>
            <Link
              href="/products"
              className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-[#142B4A] text-white text-sm font-semibold"
            >
              Shop Now <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Items List */}
            <div className="lg:col-span-8 space-y-4">
              {!cart.isMember && (
                <div className="rounded-2xl bg-[#142B4A] text-white p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-sm">
                    <Crown className="h-5 w-5 text-[#D6AD62]" />
                    <span>Unlock instant Member Prices across your cart!</span>
                  </div>
                  <Link
                    href="/membership"
                    className="rounded-xl bg-[#D6AD62] text-[#142B4A] px-4 py-1.5 text-xs font-bold hover:bg-[#E8CA8C]"
                  >
                    View Plans
                  </Link>
                </div>
              )}

              {cart.items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white border border-slate-200/80 p-4 flex gap-4"
                >
                  <Link
                    href={`/products/${item.slug}`}
                    className="h-24 w-24 rounded-xl bg-[#F3F5F8] overflow-hidden shrink-0"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  </Link>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-mono text-[#5C6777]">
                          {item.productCode}
                        </p>
                        <Link
                          href={`/products/${item.slug}`}
                          className="font-bold text-sm sm:text-base text-[#142B4A] hover:underline"
                        >
                          {item.name}
                        </Link>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge
                            variant={
                              item.pricing.priceType === "FLASH_SALE"
                                ? "flash"
                                : item.pricing.priceType === "MEMBER"
                                  ? "gold"
                                  : "muted"
                            }
                          >
                            {item.pricing.priceType.replace("_", " ")}
                          </Badge>
                          {!item.inStock && (
                            <Badge variant="danger">
                              Only {item.availableStock} left
                            </Badge>
                          )}
                        </div>
                      </div>
                      <p className="font-extrabold text-[#142B4A] text-base shrink-0">
                        {formatINR(item.lineTotal)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 mt-3">
                      <div className="inline-flex items-center rounded-lg border border-slate-200 bg-[#F3F5F8] h-8">
                        <button
                          type="button"
                          onClick={() =>
                            item.quantity > 1
                              ? updateQty(item.id, item.quantity - 1)
                              : removeItem(item.id)
                          }
                          className="px-2.5 h-full hover:bg-slate-200/70 rounded-l-lg cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-bold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.id, item.quantity + 1)}
                          className="px-2.5 h-full hover:bg-slate-200/70 rounded-r-lg cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-3 text-xs">
                        <span className="text-[#5C6777]">
                          {formatINR(item.pricing.finalPrice)} each
                        </span>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="text-red-600 hover:text-red-700 inline-flex items-center gap-1 font-semibold cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Summary */}
            <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200/80 p-6 space-y-5 sticky top-28">
              <h2 className="font-bold text-lg text-[#142B4A]">Order Summary</h2>

              <form onSubmit={applyCoupon} className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Coupon (WELCOME50)"
                    className="w-full h-10 rounded-xl border border-slate-200 pl-9 pr-3 text-xs font-mono uppercase focus:border-[#142B4A] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#F3F5F8] text-[#142B4A] text-xs font-bold hover:bg-slate-200 cursor-pointer"
                >
                  Apply
                </button>
              </form>
              {cart.couponError && (
                <p className="text-xs text-red-600 -mt-3">{cart.couponError}</p>
              )}

              <div className="space-y-2.5 text-sm border-t border-slate-100 pt-4">
                <div className="flex justify-between">
                  <span className="text-[#5C6777]">Subtotal</span>
                  <span className="font-semibold">{formatINR(cart.subtotal)}</span>
                </div>
                {cart.couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon ({cart.couponCode})</span>
                    <span className="font-semibold">
                      −{formatINR(cart.couponDiscount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-xs text-[#5C6777]">
                  <span>Shipping</span>
                  <span>Calculated at checkout</span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-[#142B4A] border-t border-slate-100 pt-3">
                  <span>Estimated Total</span>
                  <span>{formatINR(cart.estimatedTotal)}</span>
                </div>
                {cart.totalSavings > 0 && (
                  <p className="text-xs text-emerald-700 font-semibold">
                    You save {formatINR(cart.totalSavings)} off MRP!
                  </p>
                )}
              </div>

              <Link
                href="/checkout"
                className="w-full h-12 rounded-xl bg-[#142B4A] text-white font-bold text-sm hover:bg-[#1E3E69] inline-flex items-center justify-center gap-2 transition-colors"
              >
                Proceed to Checkout
                <ArrowRight className="h-4 w-4" />
              </Link>
              <p className="text-[11px] text-center text-[#5C6777]">
                Adding items to cart does not deduct stock. Inventory is reserved atomically during checkout.
              </p>
            </div>
          </div>
        )}
      </main>
      <StoreFooter />
    </div>
  );
}

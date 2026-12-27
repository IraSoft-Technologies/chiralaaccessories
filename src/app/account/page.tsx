"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Crown, Package, MapPin, LogOut, Heart } from "lucide-react";
import { StoreHeader } from "@/components/storefront/store-header";
import { StoreFooter } from "@/components/storefront/store-footer";
import { useAppContext } from "@/components/providers/app-providers";
import { formatINR, formatISTDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface OrderSummary {
  id: string;
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  grandTotal: string | number;
  createdAt: string;
  items: { id: string; productNameSnapshot: string; quantity: number }[];
  shipment?: {
    awbNumber?: string | null;
    courierName?: string | null;
    trackingUrl?: string | null;
    lrPhotoUrl?: string | null;
  } | null;
}

export default function AccountPage() {
  const router = useRouter();
  const { customer, refreshAuth, notify } = useAppContext();
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [addresses, setAddresses] = useState<
    { id: string; label: string; recipientName: string; line1: string; city: string; pincode: string }[]
  >([]);
  const [wishlist, setWishlist] = useState<
    { id: string; product: { id: string; name: string; slug: string; regularPrice: string | number } }[]
  >([]);

  useEffect(() => {
    if (!customer) return;
    Promise.all([
      fetch("/api/v1/orders").then((r) => r.json()).catch(() => ({})),
      fetch("/api/v1/addresses").then((r) => r.json()).catch(() => ({})),
      fetch("/api/v1/wishlist").then((r) => r.json()).catch(() => ({})),
    ]).then(([oJson, aJson, wJson]) => {
      setOrders(oJson?.data?.orders ?? []);
      setAddresses(aJson?.data?.addresses ?? []);
      setWishlist(wJson?.data?.items ?? []);
    });
  }, [customer]);

  const logout = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    await refreshAuth();
    notify("Signed out successfully", "info");
    router.push("/");
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F5F8]">
      <StoreHeader />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {!customer ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center space-y-4">
            <h1 className="font-display text-3xl font-bold text-[#142B4A]">
              My Account
            </h1>
            <p className="text-sm text-[#5C6777]">
              Sign in with your email address to view your orders, saved addresses, membership status, and wishlist.
            </p>
            <Link
              href="/login"
              className="inline-flex h-11 px-6 items-center rounded-xl bg-[#142B4A] text-white text-sm font-bold"
            >
              Sign In with Email OTP
            </Link>
          </div>
        ) : (
          <>
            {/* Profile Hero */}
            <div className="rounded-3xl bg-[#142B4A] text-white p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-[#D6AD62]">{customer.customerCode}</p>
                <h1 className="font-display text-3xl font-bold mt-1">{customer.fullName}</h1>
                <p className="text-sm text-slate-300 mt-0.5">
                  {customer.email || (customer.mobileNumber ? `+91 ${customer.mobileNumber}` : "")}
                  {customer.email && customer.mobileNumber ? ` • +91 ${customer.mobileNumber}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                className="h-10 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            </div>

            {/* Membership Status */}
            <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="h-11 w-11 rounded-2xl bg-[#D6AD62]/20 text-[#8B6722] flex items-center justify-center">
                  <Crown className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="font-bold text-[#142B4A]">Membership Status</h2>
                  {customer.activeMembership ? (
                    <p className="text-sm text-[#5C6777] mt-0.5">
                      <span className="font-bold text-emerald-700">
                        ACTIVE – {customer.activeMembership.planName}
                      </span>{" "}
                      ({customer.activeMembership.membershipNumber})
                      {customer.activeMembership.endDate &&
                        ` • Valid until ${formatISTDate(customer.activeMembership.endDate)}`}
                    </p>
                  ) : (
                    <p className="text-sm text-[#5C6777] mt-0.5">
                      Regular Customer — upgrade to unlock automatic Member Pricing.
                    </p>
                  )}
                </div>
              </div>
              <Link
                href="/membership"
                className="h-10 px-5 rounded-xl bg-[#D6AD62] text-[#142B4A] text-xs font-bold inline-flex items-center hover:bg-[#E8CA8C]"
              >
                {customer.activeMembership ? "View / Renew Plan" : "Explore Plans"}
              </Link>
            </div>

            {/* Orders */}
            <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
              <h2 className="font-bold text-lg text-[#142B4A] flex items-center gap-2">
                <Package className="h-5 w-5 text-[#B58B3F]" /> Order History
              </h2>
              {orders.length === 0 ? (
                <p className="text-sm text-[#5C6777]">You haven&apos;t placed any orders yet.</p>
              ) : (
                <div className="space-y-3">
                  {orders.map((o) => (
                    <div
                      key={o.id}
                      className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="font-mono text-sm font-bold text-[#142B4A]">
                          {o.orderNumber}
                        </p>
                        <p className="text-xs text-[#5C6777]">
                          {formatISTDate(o.createdAt)} • {o.items.length} item(s) • {o.paymentMethod}
                        </p>
                        {o.shipment?.awbNumber && (
                          <div className="pt-1 space-y-1.5">
                            <p className="text-xs text-emerald-700 font-semibold">
                              {o.shipment.courierName || "Courier"} • Tracking / LR:{" "}
                              <span className="font-mono">{o.shipment.awbNumber}</span>
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              {o.shipment.trackingUrl && (
                                <a
                                  href={o.shipment.trackingUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1 rounded-lg bg-[#142B4A] text-white text-[11px] font-bold hover:bg-[#1E3E69]"
                                >
                                  Track Shipment ↗
                                </a>
                              )}
                              {o.shipment.lrPhotoUrl && (
                                <a
                                  href={o.shipment.lrPhotoUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1 rounded-lg bg-[#D6AD62]/20 text-[#8B6722] border border-[#D6AD62]/50 text-[11px] font-bold hover:bg-[#D6AD62]/30"
                                >
                                  View LR Copy ↗
                                </a>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant={o.orderStatus === "DELIVERED" ? "success" : "navy"}>
                          {o.orderStatus.replace(/_/g, " ")}
                        </Badge>
                        <span className="font-extrabold text-[#142B4A]">
                          {formatINR(o.grandTotal)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Addresses & Wishlist */}
            <div className="grid md:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
                <h2 className="font-bold text-base text-[#142B4A] flex items-center gap-2">
                  <MapPin className="h-4.5 w-4.5 text-[#B58B3F]" /> Saved Addresses
                </h2>
                {addresses.length === 0 ? (
                  <p className="text-xs text-[#5C6777]">No saved addresses yet.</p>
                ) : (
                  addresses.map((a) => (
                    <div key={a.id} className="rounded-xl bg-[#F3F5F8] p-3 text-xs space-y-0.5">
                      <p className="font-bold text-[#142B4A]">
                        {a.recipientName} ({a.label})
                      </p>
                      <p className="text-[#5C6777]">
                        {a.line1}, {a.city} – {a.pincode}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
                <h2 className="font-bold text-base text-[#142B4A] flex items-center gap-2">
                  <Heart className="h-4.5 w-4.5 text-[#B58B3F]" /> Wishlist
                </h2>
                {wishlist.length === 0 ? (
                  <p className="text-xs text-[#5C6777]">No saved wishlist items yet.</p>
                ) : (
                  wishlist.map((w) => (
                    <Link
                      key={w.id}
                      href={`/products/${w.product.slug}`}
                      className="rounded-xl bg-[#F3F5F8] p-3 flex justify-between items-center text-xs hover:bg-slate-200/70"
                    >
                      <span className="font-bold text-[#142B4A]">{w.product.name}</span>
                      <span className="font-semibold">{formatINR(w.product.regularPrice)}</span>
                    </Link>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </main>
      <StoreFooter />
    </div>
  );
}

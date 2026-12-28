"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Truck, MapPin, CheckCircle2 } from "lucide-react";
import { StoreHeader } from "@/components/storefront/store-header";
import { StoreFooter } from "@/components/storefront/store-footer";
import { useAppContext } from "@/components/providers/app-providers";
import { formatINR } from "@/lib/utils";
import { Input, Label } from "@/components/ui/input";

interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  mobileNumber: string;
  line1: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { customer, refreshCartCount, notify } = useAppContext();
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [useNewAddress, setUseNewAddress] = useState(true);
  const [newAddress, setNewAddress] = useState({
    label: "Home",
    recipientName: "",
    mobileNumber: "",
    line1: "",
    line2: "",
    landmark: "",
    city: "Chirala",
    state: "Andhra Pradesh",
    pincode: "523155",
  });
  const [deliveryType, setDeliveryType] = useState<"LOCAL" | "COURIER">("LOCAL");
  const [paymentMethod, setPaymentMethod] = useState<
    "RAZORPAY" | "RAZORPAY_UPI" | "MANUAL_UPI" | "COD"
  >("COD");
  const [manualUtr, setManualUtr] = useState("");
  const [subtotal, setSubtotal] = useState(0);
  const [codAllowed, setCodAllowed] = useState(true);
  const [codBlockedItems, setCodBlockedItems] = useState<string[]>([]);
  const [shippingQuote, setShippingQuote] = useState<{
    serviceable: boolean;
    totalCharge: number;
    zoneName: string;
    codAvailable: boolean;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    grandTotal: number;
    paymentMethod: string;
    adminWhatsAppUrl?: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/v1/cart", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        setSubtotal(Number(j.data?.estimatedTotal ?? 0));
        const allowed = j.data?.codAllowed !== false;
        setCodAllowed(allowed);
        setCodBlockedItems(Array.isArray(j.data?.codBlockedItems) ? j.data.codBlockedItems : []);
        if (!allowed) {
          setPaymentMethod((prev) => (prev === "COD" ? "MANUAL_UPI" : prev));
        }
      })
      .catch(() => {});

    if (customer) {
      fetch("/api/v1/addresses", { cache: "no-store" })
        .then((r) => r.json())
        .then((j) => {
          const list: SavedAddress[] = j.data?.addresses ?? [];
          setAddresses(list);
          if (list.length > 0) {
            const def = list.find((a) => a.isDefault) ?? list[0]!;
            setSelectedAddressId(def.id);
            setUseNewAddress(false);
          }
        })
        .catch(() => {});
    }
  }, [customer]);

  const activePincode = useNewAddress
    ? newAddress.pincode
    : addresses.find((a) => a.id === selectedAddressId)?.pincode || "";

  useEffect(() => {
    if (!/^\d{6}$/.test(activePincode)) {
      setShippingQuote(null);
      return;
    }
    fetch("/api/v1/shipping/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pincode: activePincode,
        deliveryType,
        subtotal,
        paymentMethod,
      }),
    })
      .then((r) => r.json())
      .then((j) => setShippingQuote(j.data?.quote ?? null))
      .catch(() => setShippingQuote(null));
  }, [activePincode, deliveryType, subtotal, paymentMethod]);

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) {
      router.push("/login?next=/checkout");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addressId: useNewAddress ? undefined : selectedAddressId,
          newAddress: useNewAddress ? newAddress : undefined,
          deliveryType,
          paymentMethod,
          manualReferenceUtr: paymentMethod === "MANUAL_UPI" ? manualUtr : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Checkout failed.", "error");
        return;
      }
      await refreshCartCount();
      setConfirmedOrder({
        orderNumber: json.data.order.orderNumber,
        grandTotal: Number(json.data.order.grandTotal),
        paymentMethod: json.data.order.paymentMethod,
        adminWhatsAppUrl: json.data.adminWhatsAppUrl,
      });
      notify("Order placed successfully!", "success");
    } catch {
      notify("Unable to complete checkout right now.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F3F5F8]">
        <StoreHeader />
        <main className="flex-1 max-w-xl mx-auto px-4 py-16">
          <div className="rounded-3xl bg-white border border-slate-200 p-8 sm:p-10 text-center space-y-4 shadow-sm">
            <div className="h-16 w-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h1 className="font-display text-3xl font-bold text-[#142B4A]">
              Order Confirmed!
            </h1>
            <p className="text-sm text-[#5C6777]">
              Order Number:{" "}
              <span className="font-mono font-bold text-[#142B4A]">
                {confirmedOrder.orderNumber}
              </span>
            </p>
            <p className="text-lg font-extrabold text-[#142B4A]">
              Payable Total: {formatINR(confirmedOrder.grandTotal)} ({confirmedOrder.paymentMethod})
            </p>
            <div className="pt-4 flex flex-wrap justify-center gap-3">
              {confirmedOrder.adminWhatsAppUrl && (
                <a
                  href={confirmedOrder.adminWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-11 px-6 rounded-xl bg-[#16A34A] text-white text-sm font-bold inline-flex items-center hover:bg-[#15803D]"
                >
                  Send Order Copy on WhatsApp
                </a>
              )}
              <Link
                href="/account"
                className="h-11 px-6 rounded-xl bg-[#142B4A] text-white text-sm font-bold inline-flex items-center"
              >
                Track My Order
              </Link>
              <Link
                href="/products"
                className="h-11 px-6 rounded-xl border border-slate-200 text-[#142B4A] text-sm font-semibold inline-flex items-center"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        </main>
        <StoreFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F5F8]">
      <StoreHeader />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <h1 className="font-display text-3xl font-bold text-[#142B4A] mb-6">
          Secure Checkout
        </h1>

        {!customer && (
          <div className="mb-6 rounded-2xl bg-[#142B4A] text-white p-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">
              Sign in with your email OTP to complete your order and apply active membership pricing.
            </p>
            <Link
              href="/login?next=/checkout"
              className="rounded-xl bg-[#D6AD62] text-[#142B4A] px-5 py-2 text-xs font-bold hover:bg-[#E8CA8C]"
            >
              Sign In / Register
            </Link>
          </div>
        )}

        <form onSubmit={placeOrder} className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-6">
            {/* Step 1: Delivery Address */}
            <div className="rounded-2xl bg-white border border-slate-200/80 p-6 space-y-4">
              <h2 className="font-bold text-base text-[#142B4A] flex items-center gap-2">
                <MapPin className="h-4.5 w-4.5 text-[#B58B3F]" />
                1. Delivery Address
              </h2>

              {addresses.length > 0 && (
                <div className="space-y-2">
                  {addresses.map((addr) => (
                    <label
                      key={addr.id}
                      className={`flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer ${
                        !useNewAddress && selectedAddressId === addr.id
                          ? "border-[#142B4A] bg-[#F3F5F8]"
                          : "border-slate-200"
                      }`}
                    >
                      <input
                        type="radio"
                        checked={!useNewAddress && selectedAddressId === addr.id}
                        onChange={() => {
                          setUseNewAddress(false);
                          setSelectedAddressId(addr.id);
                        }}
                        className="mt-1 accent-[#142B4A]"
                      />
                      <div className="text-xs space-y-0.5">
                        <p className="font-bold text-[#142B4A]">
                          {addr.recipientName} ({addr.label}) • {addr.mobileNumber}
                        </p>
                        <p className="text-[#5C6777]">
                          {addr.line1}, {addr.city}, {addr.state} – {addr.pincode}
                        </p>
                      </div>
                    </label>
                  ))}
                  <button
                    type="button"
                    onClick={() => setUseNewAddress(!useNewAddress)}
                    className="text-xs font-bold text-[#B58B3F] hover:underline cursor-pointer"
                  >
                    {useNewAddress ? "Use saved address" : "+ Add a new delivery address"}
                  </button>
                </div>
              )}

              {useNewAddress && (
                <div className="grid sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <Label>Recipient Name</Label>
                    <Input
                      required
                      value={newAddress.recipientName}
                      onChange={(e) => setNewAddress({ ...newAddress, recipientName: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Mobile Number</Label>
                    <Input
                      required
                      value={newAddress.mobileNumber}
                      onChange={(e) => setNewAddress({ ...newAddress, mobileNumber: e.target.value })}
                      placeholder="10-digit Indian mobile"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>Street / Door No. / Area</Label>
                    <Input
                      required
                      value={newAddress.line1}
                      onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>City</Label>
                    <Input
                      required
                      value={newAddress.city}
                      onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>State</Label>
                    <Input
                      required
                      value={newAddress.state}
                      onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Pincode</Label>
                    <Input
                      required
                      maxLength={6}
                      value={newAddress.pincode}
                      onChange={(e) => setNewAddress({ ...newAddress, pincode: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Landmark (Optional)</Label>
                    <Input
                      value={newAddress.landmark}
                      onChange={(e) => setNewAddress({ ...newAddress, landmark: e.target.value })}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Delivery Method */}
            <div className="rounded-2xl bg-white border border-slate-200/80 p-6 space-y-4">
              <h2 className="font-bold text-base text-[#142B4A] flex items-center gap-2">
                <Truck className="h-4.5 w-4.5 text-[#B58B3F]" />
                2. Delivery Mode
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  {
                    value: "LOCAL" as const,
                    title: "Chirala Local Delivery",
                    desc: "Same / next-day local runner in Chirala",
                  },
                  {
                    value: "COURIER" as const,
                    title: "Nationwide Courier",
                    desc: "Any courier / parcel service with tracking ID, link & LR photo",
                  },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className={`rounded-xl border p-4 cursor-pointer ${
                      deliveryType === opt.value
                        ? "border-[#142B4A] bg-[#F3F5F8]"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        checked={deliveryType === opt.value}
                        onChange={() => setDeliveryType(opt.value)}
                        className="mt-0.5 accent-[#142B4A]"
                      />
                      <div>
                        <p className="text-sm font-bold text-[#142B4A]">{opt.title}</p>
                        <p className="text-xs text-[#5C6777]">{opt.desc}</p>
                      </div>
                    </div>
                  </label>
                ))}
              </div>
              {shippingQuote && (
                <p
                  className={`text-xs font-semibold ${
                    shippingQuote.serviceable ? "text-emerald-700" : "text-red-600"
                  }`}
                >
                  {shippingQuote.serviceable
                    ? `✓ ${shippingQuote.zoneName} — Shipping: ${shippingQuote.totalCharge === 0 ? "FREE" : formatINR(shippingQuote.totalCharge)}`
                    : `✕ ${shippingQuote.zoneName}`}
                </p>
              )}
            </div>

            {/* Step 3: Payment Method */}
            <div className="rounded-2xl bg-white border border-slate-200/80 p-6 space-y-4">
              <h2 className="font-bold text-base text-[#142B4A] flex items-center gap-2">
                <ShieldCheck className="h-4.5 w-4.5 text-[#B58B3F]" />
                3. Payment Method
              </h2>
              {!codAllowed && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
                  <strong>Prepaid Only Order:</strong> Cash on Delivery is not available for{" "}
                  <span className="font-semibold">{codBlockedItems.join(", ")}</span>. Please pay using UPI or Razorpay.
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  { value: "COD" as const, title: "Cash on Delivery", desc: codAllowed ? "Pay cash upon delivery" : "Disabled for prepaid-only item(s)" },
                  { value: "MANUAL_UPI" as const, title: "Direct UPI (Verify UTR)", desc: "Transfer & submit reference" },
                  { value: "RAZORPAY_UPI" as const, title: "UPI via Razorpay", desc: "Instant verified UPI" },
                  { value: "RAZORPAY" as const, title: "Razorpay Online", desc: "Cards, NetBanking, Wallets" },
                ].map((opt) => {
                  const disabled = opt.value === "COD" && !codAllowed;
                  return (
                    <label
                      key={opt.value}
                      className={`rounded-xl border p-3.5 ${
                        disabled
                          ? "border-slate-200 bg-slate-50 opacity-55 cursor-not-allowed"
                          : paymentMethod === opt.value
                            ? "border-[#142B4A] bg-[#F3F5F8] cursor-pointer"
                            : "border-slate-200 cursor-pointer"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          disabled={disabled}
                          checked={paymentMethod === opt.value}
                          onChange={() => {
                            if (!disabled) setPaymentMethod(opt.value);
                          }}
                          className="mt-0.5 accent-[#142B4A]"
                        />
                        <div>
                          <p className="text-sm font-bold text-[#142B4A]">{opt.title}</p>
                          <p className="text-xs text-[#5C6777]">{opt.desc}</p>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>

              {paymentMethod === "MANUAL_UPI" && (
                <div className="pt-2">
                  <Label>UPI Reference / UTR Number</Label>
                  <Input
                    value={manualUtr}
                    onChange={(e) => setManualUtr(e.target.value)}
                    placeholder="Pay to chiralaaccessories@upi and paste 12-digit UTR"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Summary Sidebar */}
          <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200/80 p-6 space-y-4 sticky top-28">
            <h2 className="font-bold text-lg text-[#142B4A]">Payable Summary</h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#5C6777]">Items Subtotal</span>
                <span className="font-semibold">{formatINR(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5C6777]">Delivery Charge</span>
                <span className="font-semibold">
                  {shippingQuote ? formatINR(shippingQuote.totalCharge) : "—"}
                </span>
              </div>
              <div className="flex justify-between text-lg font-extrabold text-[#142B4A] border-t border-slate-100 pt-3">
                <span>Grand Total</span>
                <span>
                  {formatINR(subtotal + (shippingQuote?.totalCharge ?? 0))}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !customer}
              className="w-full h-12 rounded-xl bg-[#D6AD62] text-[#142B4A] font-bold text-sm hover:bg-[#E8CA8C] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Reserving Stock & Placing Order…" : "Confirm Order"}
            </button>
            <p className="text-[11px] text-[#5C6777] text-center">
              All prices, coupons, stock availability &amp; delivery charges are recomputed atomically on the server.
            </p>
          </div>
        </form>
      </main>
      <StoreFooter />
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Crown, Check, Sparkles, Truck, Zap, ShieldCheck } from "lucide-react";
import type { StorefrontMembershipPlanDTO } from "@/lib/preview-data";
import { formatINR } from "@/lib/utils";
import { useAppContext } from "@/components/providers/app-providers";
import { Badge } from "@/components/ui/badge";

export function MembershipClient({
  plans,
}: {
  plans: StorefrontMembershipPlanDTO[];
}) {
  const router = useRouter();
  const { customer, notify, refreshAuth } = useAppContext();
  const [selectedPlan, setSelectedPlan] = useState<StorefrontMembershipPlanDTO | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"RAZORPAY" | "MANUAL_UPI">("MANUAL_UPI");
  const [utr, setUtr] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleJoin = async () => {
    if (!selectedPlan) return;
    if (!customer) {
      notify("Please sign in with your mobile number first.", "info");
      router.push("/login?next=/membership");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/memberships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: selectedPlan.id,
          paymentMethod,
          manualReferenceUtr: paymentMethod === "MANUAL_UPI" ? utr : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Could not start membership purchase.", "error");
        return;
      }
      await refreshAuth();
      notify(
        paymentMethod === "MANUAL_UPI"
          ? `Membership request submitted (${json.data.membership.membershipNumber}). Admin will verify your UPI payment shortly!`
          : `Order initiated (${json.data.membership.membershipNumber}) via ${json.data.paymentOrder?.provider || "payment gateway"}.`,
        "success"
      );
      setSelectedPlan(null);
      setUtr("");
      router.push("/account");
    } catch {
      notify("Unable to submit membership request right now.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-12">
      {/* Plans Grid */}
      <div className="grid md:grid-cols-3 gap-6">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={`rounded-3xl p-7 flex flex-col border transition-all ${
              plan.isPopular
                ? "bg-[#142B4A] text-white border-[#D6AD62] shadow-xl scale-[1.01]"
                : "bg-white text-[#202936] border-slate-200/90 shadow-sm"
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <div
                className={`h-11 w-11 rounded-2xl flex items-center justify-center ${
                  plan.isPopular
                    ? "bg-[#D6AD62]/20 text-[#D6AD62]"
                    : "bg-[#F3F5F8] text-[#142B4A]"
                }`}
              >
                <Crown className="h-5 w-5" />
              </div>
              {plan.isPopular && <Badge variant="goldSolid">Most Popular</Badge>}
            </div>

            <h2 className="font-display text-2xl font-bold">{plan.name}</h2>
            <p
              className={`text-xs mt-1.5 leading-relaxed ${
                plan.isPopular ? "text-slate-300" : "text-[#5C6777]"
              }`}
            >
              {plan.description}
            </p>

            <div className="mt-5 pb-5 border-b border-current/10 flex items-baseline gap-1.5">
              <span className="text-4xl font-extrabold">{formatINR(plan.fee)}</span>
              <span className={plan.isPopular ? "text-slate-300 text-xs" : "text-[#5C6777] text-xs"}>
                / {plan.validityDays} days
              </span>
            </div>

            <ul className="mt-5 space-y-2.5 text-sm flex-1">
              {plan.benefits.map((b) => (
                <li key={b} className="flex items-start gap-2.5">
                  <Check
                    className={`h-4 w-4 shrink-0 mt-0.5 ${
                      plan.isPopular ? "text-[#D6AD62]" : "text-emerald-600"
                    }`}
                  />
                  <span>{b}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => setSelectedPlan(plan)}
              className={`mt-7 h-11 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                plan.isPopular
                  ? "bg-[#D6AD62] text-[#142B4A] hover:bg-[#E8CA8C]"
                  : "bg-[#142B4A] text-white hover:bg-[#1E3E69]"
              }`}
            >
              Choose {plan.name}
            </button>
          </div>
        ))}
      </div>

      {/* Checkout Modal */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between">
              <div>
                <Badge variant="gold">Activate Membership</Badge>
                <h3 className="font-display text-2xl font-bold text-[#142B4A] mt-2">
                  {selectedPlan.name}
                </h3>
                <p className="text-sm text-[#5C6777]">
                  {formatINR(selectedPlan.fee)} for {selectedPlan.validityDays} days
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="text-slate-400 hover:text-[#142B4A] text-xl font-bold cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wide text-[#5C6777]">
                Payment Method
              </p>
              <label className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 cursor-pointer hover:border-[#142B4A]">
                <input
                  type="radio"
                  name="mpay"
                  checked={paymentMethod === "MANUAL_UPI"}
                  onChange={() => setPaymentMethod("MANUAL_UPI")}
                  className="accent-[#142B4A]"
                />
                <div className="text-xs">
                  <p className="font-bold text-[#142B4A]">Direct UPI (Admin Verified)</p>
                  <p className="text-[#5C6777]">Pay to chiralaaccessories@upi &amp; enter UTR</p>
                </div>
              </label>
              <label className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 cursor-pointer hover:border-[#142B4A]">
                <input
                  type="radio"
                  name="mpay"
                  checked={paymentMethod === "RAZORPAY"}
                  onChange={() => setPaymentMethod("RAZORPAY")}
                  className="accent-[#142B4A]"
                />
                <div className="text-xs">
                  <p className="font-bold text-[#142B4A]">Razorpay Online / UPI</p>
                  <p className="text-[#5C6777]">Uses Razorpay sandbox/live or mock dev adapter</p>
                </div>
              </label>
            </div>

            {paymentMethod === "MANUAL_UPI" && (
              <div>
                <label className="block text-xs font-semibold text-[#5C6777] mb-1">
                  UPI Reference / UTR Number (optional now)
                </label>
                <input
                  type="text"
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                  placeholder="e.g. 436120987654"
                  className="w-full h-10 rounded-xl border border-slate-200 px-3 text-sm focus:border-[#142B4A] focus:outline-none"
                />
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={handleJoin}
              className="w-full h-11 rounded-xl bg-[#142B4A] text-white font-bold text-sm hover:bg-[#1E3E69] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Processing…" : `Proceed (${formatINR(selectedPlan.fee)})`}
            </button>
          </div>
        </div>
      )}

      {/* Comparison Table */}
      <div className="rounded-3xl bg-white border border-slate-200/90 overflow-hidden shadow-xs">
        <div className="p-6 border-b border-slate-100">
          <h2 className="font-display text-2xl font-bold text-[#142B4A]">
            Regular Customer vs. Paid Member
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F3F5F8] text-[#142B4A] text-xs uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3.5 font-bold">Benefit</th>
                <th className="px-6 py-3.5 font-bold">Regular Customer</th>
                <th className="px-6 py-3.5 font-bold text-[#8B6722]">Paid Member</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[
                { label: "Browse full catalogue & product IDs", reg: "Yes", mem: "Yes" },
                { label: "See both Regular & Member prices", reg: "Yes", mem: "Yes" },
                { label: "Pay exclusive Member Prices", reg: "No", mem: "Automatic at Checkout" },
                { label: "Free local delivery in Chirala", reg: "Above ₹499", mem: "Gold & Platinum plans" },
                { label: "Member-only coupons & Flash alerts", reg: "Standard offers", mem: "Exclusive access" },
                { label: "Expiry reminders before renewal", reg: "—", mem: "Automatic WhatsApp alert" },
              ].map((row) => (
                <tr key={row.label} className="hover:bg-[#F3F5F8]/50">
                  <td className="px-6 py-3.5 font-medium text-[#202936]">{row.label}</td>
                  <td className="px-6 py-3.5 text-[#5C6777]">{row.reg}</td>
                  <td className="px-6 py-3.5 font-bold text-[#142B4A]">{row.mem}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Highlights */}
      <div className="grid sm:grid-cols-3 gap-4">
        {[
          { icon: Sparkles, title: "Auto-Activated Discounts", desc: "Active memberships apply server-verified pricing immediately." },
          { icon: Truck, title: "Chirala Delivery Perks", desc: "Eligible plans unlock free local delivery inside Chirala." },
          { icon: ShieldCheck, title: "Admin-Controlled Lifecycle", desc: "Pending, Active, Expired, Suspended & Cancelled statuses with full history." },
        ].map((h) => (
          <div key={h.title} className="rounded-2xl bg-white border border-slate-200/80 p-5 flex gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-[#D6AD62]/15 text-[#8B6722] flex items-center justify-center shrink-0">
              <h.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#142B4A]">{h.title}</p>
              <p className="text-xs text-[#5C6777] mt-1">{h.desc}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="sr-only">
        <Zap />
      </div>
    </div>
  );
}

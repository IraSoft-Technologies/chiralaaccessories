import React from "react";
import { notFound } from "next/navigation";
import { StoreHeader } from "@/components/storefront/store-header";
import { StoreFooter } from "@/components/storefront/store-footer";

const POLICIES: Record<string, { title: string; sections: { h: string; p: string }[] }> = {
  shipping: {
    title: "Shipping & Delivery Policy",
    sections: [
      {
        h: "Local Chirala Delivery",
        p: "Orders inside eligible Chirala pincodes (523155 and surrounding configured zones) are delivered locally within 1 business day. Free local delivery applies automatically above the configured order threshold or with eligible Gold/Platinum memberships.",
      },
      {
        h: "Nationwide Courier Shipping",
        p: "Pan-India orders are dispatched through Shiprocket / compatible courier partners with live AWB tracking. Estimated delivery is 2–7 business days depending on destination pincode serviceability.",
      },
    ],
  },
  returns: {
    title: "Returns, Cancellation & Refund Policy",
    sections: [
      {
        h: "Order Cancellation",
        p: "Orders in PENDING, CONFIRMED, or PROCESSING state can be cancelled from My Account before packing/dispatch. Reserved or sold stock is restored atomically upon cancellation.",
      },
      {
        h: "Returns & Refunds",
        p: "Approved returns are refunded to the original Razorpay/UPI source (or tracked manual refund). Food items such as desi cow ghee are non-returnable once opened unless damaged on arrival.",
      },
    ],
  },
  privacy: {
    title: "Privacy Policy & Data Protection",
    sections: [
      {
        h: "Information We Collect",
        p: "We collect mobile numbers (for OTP authentication and order updates), names, delivery addresses, and order records strictly to fulfil purchases and manage memberships.",
      },
      {
        h: "Marketing Consent & Payment Security",
        p: "Promotional WhatsApp/email alerts are sent only when explicit opt-in consent is given. Payment card numbers are never stored on Chirala Accessories servers.",
      },
    ],
  },
};

export default async function PolicyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const policy = POLICIES[slug];
  if (!policy) notFound();

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F5F8]">
      <StoreHeader />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-12">
        <article className="rounded-3xl bg-white border border-slate-200 p-8 sm:p-10 space-y-6">
          <h1 className="font-display text-3xl font-bold text-[#142B4A]">
            {policy.title}
          </h1>
          {policy.sections.map((s) => (
            <div key={s.h} className="space-y-2">
              <h2 className="font-bold text-base text-[#142B4A]">{s.h}</h2>
              <p className="text-sm text-[#5C6777] leading-relaxed">{s.p}</p>
            </div>
          ))}
        </article>
      </main>
      <StoreFooter />
    </div>
  );
}

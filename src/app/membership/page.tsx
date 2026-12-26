import React from "react";
import { Crown } from "lucide-react";
import { getMembershipPlansPublic } from "@/services/catalogue.service";
import { StoreHeader } from "@/components/storefront/store-header";
import { StoreFooter } from "@/components/storefront/store-footer";
import { MembershipClient } from "@/components/storefront/membership-client";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Membership Plans & Member Pricing",
  description:
    "Compare Regular and Paid Membership plans at Chirala Accessories to unlock exclusive member prices, free local Chirala delivery, and early Flash Sale access.",
};

export default async function MembershipPage() {
  const { plans } = await getMembershipPlansPublic();

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F5F8]">
      <StoreHeader />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <Badge variant="gold">
            <Crown className="h-3.5 w-3.5" /> Exclusive Member Pricing
          </Badge>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#142B4A]">
            Save More on Every Purchase
          </h1>
          <p className="text-sm sm:text-base text-[#5C6777] leading-relaxed">
            Plans are fully configurable by Chirala Accessories administrators. Join once to enjoy automatic member-exclusive pricing across our entire catalogue.
          </p>
        </div>

        <MembershipClient plans={plans} />
      </main>
      <StoreFooter />
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingBag,
  User,
  Crown,
  Zap,
  Menu,
  X,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { BrandLogo } from "./brand-logo";
import { useAppContext } from "@/components/providers/app-providers";

export function StoreHeader({ announcement }: { announcement?: string }) {
  const router = useRouter();
  const { customer, cartCount } = useAppContext();
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    router.push(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : "/products");
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      {/* Announcement Bar */}
      <div className="bg-[#142B4A] text-white text-[11px] sm:text-xs font-medium py-2 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-center">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#D6AD62] shrink-0" />
          <p className="line-clamp-1">
            {announcement ||
              "Free Local Delivery in Chirala above ₹499 • Nationwide Shipping Across India • Welcome Offer: WELCOME50"}
          </p>
        </div>
      </div>

      {/* Main Header Row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 rounded-xl text-[#142B4A] hover:bg-[#F3F5F8]"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <BrandLogo size="md" />
        </div>

        {/* Desktop Search */}
        <form
          onSubmit={handleSearch}
          className="hidden md:flex flex-1 max-w-md relative"
        >
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search handbags, ghee, toys or product ID (CA-HB-001)…"
            className="w-full h-10 rounded-full bg-[#F3F5F8] border border-transparent pl-10 pr-4 text-sm text-[#202936] placeholder:text-slate-400 focus:bg-white focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#D6AD62]/35 transition-all"
          />
        </form>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-1 text-sm font-semibold text-[#202936]">
          <Link
            href="/products"
            className="px-3 py-2 rounded-lg hover:bg-[#F3F5F8] hover:text-[#142B4A] transition-colors"
          >
            Shop
          </Link>
          <Link
            href="/flash-sales"
            className="px-3 py-2 rounded-lg hover:bg-rose-50 text-rose-600 inline-flex items-center gap-1 transition-colors"
          >
            <Zap className="h-3.5 w-3.5 fill-rose-600" />
            Flash Sale
          </Link>
          <Link
            href="/membership"
            className="px-3 py-2 rounded-lg hover:bg-[#D6AD62]/15 text-[#142B4A] inline-flex items-center gap-1 transition-colors"
          >
            <Crown className="h-3.5 w-3.5 text-[#D6AD62]" />
            Membership
          </Link>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href={customer ? "/account" : "/login"}
            className="inline-flex items-center gap-2 h-10 px-2.5 sm:px-3.5 rounded-xl text-sm font-semibold text-[#142B4A] hover:bg-[#F3F5F8] transition-colors"
          >
            <User className="h-4.5 w-4.5" />
            <span className="hidden sm:inline max-w-[100px] truncate">
              {customer ? customer.fullName.split(" ")[0] : "Account"}
            </span>
          </Link>

          <Link
            href="/cart"
            className="relative inline-flex items-center justify-center h-10 w-10 rounded-xl bg-[#142B4A] text-white hover:bg-[#1E3E69] transition-colors"
            aria-label="Shopping cart"
          >
            <ShoppingBag className="h-4.5 w-4.5" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#D6AD62] text-[#142B4A] text-[10px] font-extrabold flex items-center justify-center shadow-sm">
                {cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 pb-5 pt-3 space-y-3">
          <form onSubmit={handleSearch} className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products or ID…"
              className="w-full h-10 rounded-xl bg-[#F3F5F8] pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#D6AD62]/50"
            />
          </form>
          <div className="grid grid-cols-1 gap-1 text-sm font-semibold">
            <Link href="/products" onClick={() => setMobileOpen(false)} className="px-3 py-2.5 rounded-xl hover:bg-[#F3F5F8]">
              Shop All Products
            </Link>
            <Link href="/flash-sales" onClick={() => setMobileOpen(false)} className="px-3 py-2.5 rounded-xl hover:bg-rose-50 text-rose-600 flex items-center gap-2">
              <Zap className="h-4 w-4" /> Flash Sales
            </Link>
            <Link href="/membership" onClick={() => setMobileOpen(false)} className="px-3 py-2.5 rounded-xl hover:bg-[#D6AD62]/15 text-[#142B4A] flex items-center gap-2">
              <Crown className="h-4 w-4 text-[#D6AD62]" /> Membership Plans
            </Link>
            <Link href="/account" onClick={() => setMobileOpen(false)} className="px-3 py-2.5 rounded-xl hover:bg-[#F3F5F8]">
              My Account & Orders
            </Link>
            <Link href="/admin" onClick={() => setMobileOpen(false)} className="px-3 py-2.5 rounded-xl hover:bg-[#F3F5F8] text-[#5C6777] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" /> Admin Portal
            </Link>
            <a
              href={`https://wa.me/${(process.env.NEXT_PUBLIC_BUSINESS_WHATSAPP_NUMBER || "916300308778").replace(/\D/g, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2.5 rounded-xl bg-emerald-50 text-emerald-700 flex items-center gap-2"
            >
              <MessageCircle className="h-4 w-4" /> Order on WhatsApp
            </a>
          </div>
        </div>
      )}
    </header>
  );
}

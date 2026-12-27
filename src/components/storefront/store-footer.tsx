import React from "react";
import Link from "next/link";
import { MapPin, Phone, Mail, MessageCircle, ShieldCheck } from "lucide-react";
import { BrandLogo } from "./brand-logo";
import { NewsletterForm } from "./newsletter-form";
import { DeveloperCredit } from "./developer-credit";

export function StoreFooter() {
  const waNumber = (
    process.env.NEXT_PUBLIC_BUSINESS_WHATSAPP_NUMBER || "916300308778"
  ).replace(/\D/g, "");

  return (
    <footer className="bg-[#142B4A] text-white mt-20">
      {/* Newsletter Strip */}
      <div className="border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid lg:grid-cols-2 gap-6 items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#D6AD62] mb-1.5">
              Daily Product Alerts
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-white">
              Never miss a Flash Sale drop
            </h3>
            <p className="text-sm text-slate-300 mt-1.5">
              Fresh handbags, pure ghee batches, festive jewellery & curated utility deals straight from Chirala.
            </p>
          </div>
          <NewsletterForm />
        </div>
      </div>

      {/* Main Columns */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-4">
          <BrandLogo variant="light" size="md" />
          <p className="text-sm text-slate-300 leading-relaxed">
            Your trusted destination in Chirala, Andhra Pradesh for curated retail accessories, pure food products, toys, and lifestyle essentials — with transparent Regular & Member pricing.
          </p>
          <a
            href={`https://wa.me/${waNumber}?text=${encodeURIComponent("Hello Chirala Accessories! I have a question.")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#15803D] transition-colors"
          >
            <MessageCircle className="h-4 w-4" />
            Chat on WhatsApp
          </a>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-[#D6AD62] mb-4">
            Shop
          </h4>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li><Link href="/products" className="hover:text-white transition-colors">All Products</Link></li>
            <li><Link href="/flash-sales" className="hover:text-white transition-colors">Today&apos;s Flash Sales</Link></li>
            <li><Link href="/products?category=fashion-accessories" className="hover:text-white transition-colors">Handbags & Belts</Link></li>
            <li><Link href="/products?category=food-grocery" className="hover:text-white transition-colors">Ghee & Food Products</Link></li>
            <li><Link href="/products?category=kids-toys" className="hover:text-white transition-colors">Kids & Toys</Link></li>
            <li><Link href="/membership" className="hover:text-white transition-colors">Membership Plans</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-[#D6AD62] mb-4">
            Customer Care
          </h4>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li><Link href="/account" className="hover:text-white transition-colors">My Account & Orders</Link></li>
            <li><Link href="/cart" className="hover:text-white transition-colors">Shopping Cart</Link></li>
            <li><Link href="/policies/shipping" className="hover:text-white transition-colors">Shipping & Local Delivery</Link></li>
            <li><Link href="/policies/returns" className="hover:text-white transition-colors">Returns & Refunds</Link></li>
            <li><Link href="/policies/privacy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
            <li><Link href="/api-docs" className="hover:text-white transition-colors">API Documentation</Link></li>
            <li>
              <Link href="/admin" className="hover:text-white inline-flex items-center gap-1.5 transition-colors">
                <ShieldCheck className="h-3.5 w-3.5 text-[#D6AD62]" /> Admin Dashboard
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-[#D6AD62] mb-4">
            Store Contact
          </h4>
          <ul className="space-y-3 text-sm text-slate-300">
            <li className="flex items-start gap-2.5">
              <MapPin className="h-4 w-4 text-[#D6AD62] shrink-0 mt-0.5" />
              <span>Main Road, Chirala, Bapatla District, Andhra Pradesh – 523155</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 text-[#D6AD62] shrink-0" />
              <a href="tel:+916300308778" className="hover:text-white transition-colors">
                +91 63003 08778 (Mithil)
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 text-[#D6AD62] shrink-0" />
              <a href="mailto:valivetimithil@gmail.com" className="hover:text-white transition-colors break-all">
                valivetimithil@gmail.com
              </a>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Legal Bar */}
      <div className="border-t border-white/10 bg-[#0D1E35]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} Chirala Accessories. All rights reserved.</p>
          <p>
            Engineered &amp; architected by{" "}
            <DeveloperCredit className="font-semibold text-[#D6AD62] hover:text-[#E8C984]" />
          </p>
        </div>
      </div>
    </footer>
  );
}

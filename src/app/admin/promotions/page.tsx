"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Tag, Plus, Pencil, Trash2, Zap, Eye, Image as ImageIcon } from "lucide-react";
import { formatINR, formatISTDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { ImageUploadField } from "@/components/admin/image-upload-field";

interface CategoryOpt {
  id: string;
  name: string;
}

interface CouponRow {
  id: string;
  code: string;
  title: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED_AMOUNT";
  discountValue: string | number;
  minOrderAmount: string | number;
  maxDiscountAmount: string | number | null;
  usageLimitTotal: number | null;
  usageLimitPerUser: number | null;
  usedCount: number;
  membersOnly: boolean;
  categoryId: string | null;
  category?: { name: string } | null;
  startAt: string;
  endAt: string;
  isActive: boolean;
}

interface PromotionRow {
  id: string;
  title: string;
  message: string;
  imageUrl: string | null;
  categoryId: string | null;
  category?: { name: string } | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
  badgeText: string | null;
  isAnnouncement: boolean;
  startAt: string | null;
  endAt: string | null;
  isActive: boolean;
  displayOrder: number;
}

interface BannerRow {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  mobileImageUrl: string | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
  placement: "HERO" | "PROMO_PRIMARY" | "PROMO_SECONDARY" | "FLASH_SALE" | "MEMBERSHIP";
  displayOrder: number;
  startAt: string | null;
  endAt: string | null;
  isActive: boolean;
}

function toDateInput(iso?: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}

export default function AdminPromotionsPage() {
  const { notify } = useAppContext();
  const [tab, setTab] = useState<"COUPONS" | "PROMOTIONS" | "BANNERS">("COUPONS");
  const [categories, setCategories] = useState<CategoryOpt[]>([]);
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [promotions, setPromotions] = useState<PromotionRow[]>([]);
  const [banners, setBanners] = useState<BannerRow[]>([]);

  // Coupon modal
  const [showCoupon, setShowCoupon] = useState(false);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [couponForm, setCouponForm] = useState({
    code: "",
    title: "",
    description: "",
    discountType: "FIXED_AMOUNT" as "PERCENTAGE" | "FIXED_AMOUNT",
    discountValue: "50",
    minOrderAmount: "499",
    maxDiscountAmount: "",
    usageLimitTotal: "",
    usageLimitPerUser: "1",
    membersOnly: false,
    categoryId: "",
    startAt: new Date().toISOString().slice(0, 10),
    endAt: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
    isActive: true,
  });

  // Promotion modal
  const [showPromo, setShowPromo] = useState(false);
  const [editingPromoId, setEditingPromoId] = useState<string | null>(null);
  const [promoForm, setPromoForm] = useState({
    title: "",
    message: "",
    imageUrl: "",
    categoryId: "",
    ctaLabel: "",
    ctaUrl: "",
    badgeText: "",
    isAnnouncement: true,
    startAt: "",
    endAt: "",
    displayOrder: "0",
    isActive: true,
  });

  // Banner modal & preview
  const [showBanner, setShowBanner] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [previewBanner, setPreviewBanner] = useState<BannerRow | null>(null);
  const [bannerForm, setBannerForm] = useState({
    title: "",
    subtitle: "",
    imageUrl: "",
    mobileImageUrl: "",
    ctaLabel: "Shop Now",
    ctaUrl: "/products",
    placement: "HERO" as BannerRow["placement"],
    displayOrder: "0",
    startAt: "",
    endAt: "",
    isActive: true,
  });

  // Delete dialog
  const [deleteState, setDeleteState] = useState<{ kind: "COUPON" | "PROMOTION" | "BANNER"; id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    const [cRes, pRes, catRes] = await Promise.all([
      fetch("/api/v1/admin/coupons", { cache: "no-store" }),
      fetch("/api/v1/admin/promotions", { cache: "no-store" }),
      fetch("/api/v1/admin/categories", { cache: "no-store" }),
    ]);
    if (cRes.ok) setCoupons((await cRes.json()).data?.coupons ?? []);
    if (pRes.ok) {
      const pj = await pRes.json();
      setPromotions(pj.data?.promotions ?? []);
      setBanners(pj.data?.banners ?? []);
    }
    if (catRes.ok) setCategories((await catRes.json()).data?.categories ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...couponForm,
      discountValue: Number(couponForm.discountValue),
      minOrderAmount: Number(couponForm.minOrderAmount || 0),
      maxDiscountAmount: couponForm.maxDiscountAmount ? Number(couponForm.maxDiscountAmount) : null,
      usageLimitTotal: couponForm.usageLimitTotal ? Number(couponForm.usageLimitTotal) : null,
      usageLimitPerUser: couponForm.usageLimitPerUser ? Number(couponForm.usageLimitPerUser) : null,
      categoryId: couponForm.categoryId || null,
      startAt: new Date(couponForm.startAt).toISOString(),
      endAt: new Date(`${couponForm.endAt}T23:59:59.000Z`).toISOString(),
    };
    const res = await fetch(
      editingCouponId ? `/api/v1/admin/coupons/${editingCouponId}` : "/api/v1/admin/coupons",
      {
        method: editingCouponId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Could not save coupon", "error");
      return;
    }
    notify(editingCouponId ? "Coupon updated" : "Coupon created", "success");
    setShowCoupon(false);
    load();
  };

  const savePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      kind: "PROMOTION",
      ...promoForm,
      categoryId: promoForm.categoryId || null,
      imageUrl: promoForm.imageUrl || null,
      ctaLabel: promoForm.ctaLabel || null,
      ctaUrl: promoForm.ctaUrl || null,
      badgeText: promoForm.badgeText || null,
      displayOrder: Number(promoForm.displayOrder || 0),
      startAt: promoForm.startAt ? new Date(promoForm.startAt).toISOString() : null,
      endAt: promoForm.endAt ? new Date(`${promoForm.endAt}T23:59:59.000Z`).toISOString() : null,
    };
    const res = await fetch(
      editingPromoId ? `/api/v1/admin/promotions/${editingPromoId}` : "/api/v1/admin/promotions",
      {
        method: editingPromoId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Could not save promotion", "error");
      return;
    }
    notify(editingPromoId ? "Promotion updated" : "Promotion published", "success");
    setShowPromo(false);
    load();
  };

  const saveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      kind: "BANNER",
      ...bannerForm,
      subtitle: bannerForm.subtitle || null,
      mobileImageUrl: bannerForm.mobileImageUrl || null,
      ctaLabel: bannerForm.ctaLabel || null,
      ctaUrl: bannerForm.ctaUrl || null,
      displayOrder: Number(bannerForm.displayOrder || 0),
      startAt: bannerForm.startAt ? new Date(bannerForm.startAt).toISOString() : null,
      endAt: bannerForm.endAt ? new Date(`${bannerForm.endAt}T23:59:59.000Z`).toISOString() : null,
    };
    const res = await fetch(
      editingBannerId ? `/api/v1/admin/promotions/${editingBannerId}` : "/api/v1/admin/promotions",
      {
        method: editingBannerId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Could not save banner", "error");
      return;
    }
    notify(editingBannerId ? "Banner updated" : "Banner created", "success");
    setShowBanner(false);
    load();
  };

  const confirmDelete = async () => {
    if (!deleteState) return;
    setDeleting(true);
    try {
      const url =
        deleteState.kind === "COUPON"
          ? `/api/v1/admin/coupons/${deleteState.id}`
          : `/api/v1/admin/promotions/${deleteState.id}?kind=${deleteState.kind}`;
      const res = await fetch(url, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Delete failed", "error");
        return;
      }
      notify(json.data?.deactivated ? `${deleteState.label} deactivated` : `${deleteState.label} deleted`, "success");
      setDeleteState(null);
      load();
    } finally {
      setDeleting(false);
    }
  };

  const togglePublish = async (kind: "COUPON" | "PROMOTION" | "BANNER", id: string, current: boolean) => {
    const res =
      kind === "COUPON"
        ? await fetch(`/api/v1/admin/coupons/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isActive: !current }),
          })
        : await fetch(`/api/v1/admin/promotions/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ kind, isActive: !current }),
          });
    if (res.ok) {
      notify(!current ? "Published / Activated" : "Paused / Unpublished", "info");
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#142B4A] flex items-center gap-2">
            <Tag className="h-5 w-5 text-[#D6AD62]" /> Coupons, Promotions &amp; Banners
          </h2>
          <p className="text-xs text-[#5C6777]">
            Manage discount coupons (incl. category restrictions), announcements, category promos, banners &amp; previews.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/flash-sales" className="h-10 px-4 rounded-xl bg-[#D6AD62]/20 text-[#8B6722] border border-[#D6AD62]/50 text-xs font-bold inline-flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5" /> Flash Sales
          </Link>
          {tab === "COUPONS" && (
            <button type="button" onClick={() => { setEditingCouponId(null); setShowCoupon(true); }} className="h-10 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="h-4 w-4" /> Add Coupon
            </button>
          )}
          {tab === "PROMOTIONS" && (
            <button type="button" onClick={() => { setEditingPromoId(null); setShowPromo(true); }} className="h-10 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="h-4 w-4" /> Add Promotion
            </button>
          )}
          {tab === "BANNERS" && (
            <button type="button" onClick={() => { setEditingBannerId(null); setShowBanner(true); }} className="h-10 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="h-4 w-4" /> Add Banner
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "COUPONS" as const, label: `Discount Coupons (${coupons.length})` },
          { key: "PROMOTIONS" as const, label: `Promotions & Category Offers (${promotions.length})` },
          { key: "BANNERS" as const, label: `Homepage Banners (${banners.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`h-9 px-4 rounded-xl text-xs font-bold cursor-pointer ${
              tab === t.key ? "bg-[#142B4A] text-white" : "bg-white border border-slate-200 text-[#142B4A]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Coupons */}
      {tab === "COUPONS" && (
        <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 font-bold">Code</th>
                <th className="px-4 py-3 font-bold">Discount &amp; Restrictions</th>
                <th className="px-4 py-3 font-bold">Usage</th>
                <th className="px-4 py-3 font-bold">Validity</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {coupons.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3">
                    <p className="font-mono font-bold text-[#142B4A]">{c.code}</p>
                    <p className="text-[10px] text-[#5C6777]">{c.title}</p>
                  </td>
                  <td className="px-4 py-3 space-y-0.5">
                    <p className="font-bold">
                      {c.discountType === "PERCENTAGE" ? `${Number(c.discountValue)}% OFF` : `${formatINR(c.discountValue)} OFF`}
                      {c.maxDiscountAmount ? ` (max ${formatINR(c.maxDiscountAmount)})` : ""}
                    </p>
                    <p className="text-[10px] text-[#5C6777]">
                      Min: {formatINR(c.minOrderAmount)}
                      {c.membersOnly ? " • Members Only" : ""}
                      {c.category?.name ? ` • Category: ${c.category.name}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3">{c.usedCount}{c.usageLimitTotal ? ` / ${c.usageLimitTotal}` : " / ∞"}</td>
                  <td className="px-4 py-3 text-[11px]">{formatISTDate(c.startAt)} → {formatISTDate(c.endAt)}</td>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => togglePublish("COUPON", c.id, c.isActive)} className="cursor-pointer">
                      <Badge variant={c.isActive ? "success" : "muted"}>{c.isActive ? "ACTIVE" : "PAUSED"}</Badge>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCouponId(c.id);
                        setCouponForm({
                          code: c.code,
                          title: c.title,
                          description: c.description || "",
                          discountType: c.discountType,
                          discountValue: String(Number(c.discountValue)),
                          minOrderAmount: String(Number(c.minOrderAmount)),
                          maxDiscountAmount: c.maxDiscountAmount ? String(Number(c.maxDiscountAmount)) : "",
                          usageLimitTotal: c.usageLimitTotal ? String(c.usageLimitTotal) : "",
                          usageLimitPerUser: c.usageLimitPerUser ? String(c.usageLimitPerUser) : "",
                          membersOnly: c.membersOnly,
                          categoryId: c.categoryId || "",
                          startAt: toDateInput(c.startAt),
                          endAt: toDateInput(c.endAt),
                          isActive: c.isActive,
                        });
                        setShowCoupon(true);
                      }}
                      className="text-[#142B4A] font-semibold hover:underline cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5 inline" /> Edit
                    </button>
                    <button type="button" onClick={() => setDeleteState({ kind: "COUPON", id: c.id, label: c.code })} className="text-red-600 font-semibold hover:underline cursor-pointer">
                      <Trash2 className="h-3.5 w-3.5 inline" /> Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Promotions */}
      {tab === "PROMOTIONS" && (
        <div className="grid md:grid-cols-2 gap-4">
          {promotions.map((p) => (
            <div key={p.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-base text-[#142B4A]">{p.title}</p>
                  <p className="text-[10px] text-[#5C6777]">
                    {p.isAnnouncement ? "Announcement Bar" : "Campaign Card"}
                    {p.category?.name ? ` • Category: ${p.category.name}` : ""}
                    {` • Priority #${p.displayOrder}`}
                  </p>
                </div>
                <button type="button" onClick={() => togglePublish("PROMOTION", p.id, p.isActive)} className="cursor-pointer">
                  <Badge variant={p.isActive ? "success" : "muted"}>{p.isActive ? "LIVE" : "DRAFT"}</Badge>
                </button>
              </div>
              {p.imageUrl && <img src={p.imageUrl} alt="" className="h-28 w-full object-cover rounded-xl bg-[#F3F5F8]" />}
              <p className="text-[#5C6777]">{p.message}</p>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setEditingPromoId(p.id);
                    setPromoForm({
                      title: p.title,
                      message: p.message,
                      imageUrl: p.imageUrl || "",
                      categoryId: p.categoryId || "",
                      ctaLabel: p.ctaLabel || "",
                      ctaUrl: p.ctaUrl || "",
                      badgeText: p.badgeText || "",
                      isAnnouncement: p.isAnnouncement,
                      startAt: toDateInput(p.startAt),
                      endAt: toDateInput(p.endAt),
                      displayOrder: String(p.displayOrder),
                      isActive: p.isActive,
                    });
                    setShowPromo(true);
                  }}
                  className="h-8 px-3 rounded-lg bg-[#F3F5F8] font-bold text-[#142B4A] cursor-pointer"
                >
                  Edit
                </button>
                <button type="button" onClick={() => setDeleteState({ kind: "PROMOTION", id: p.id, label: p.title })} className="h-8 px-3 rounded-lg bg-red-50 font-bold text-red-600 cursor-pointer">
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Banners */}
      {tab === "BANNERS" && (
        <div className="grid md:grid-cols-2 gap-4">
          {banners.map((b) => (
            <div key={b.id} className="rounded-2xl bg-white border border-slate-200 overflow-hidden text-xs">
              <div className="relative h-40 bg-[#142B4A]">
                <img src={b.imageUrl} alt={b.title} className="h-full w-full object-cover opacity-90" />
                <div className="absolute top-2.5 left-2.5 flex gap-1.5">
                  <Badge variant="goldSolid">{b.placement}</Badge>
                  <Badge variant="navy">#{b.displayOrder}</Badge>
                </div>
              </div>
              <div className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-[#142B4A]">{b.title}</p>
                    {b.subtitle && <p className="text-[11px] text-[#5C6777] line-clamp-2">{b.subtitle}</p>}
                  </div>
                  <button type="button" onClick={() => togglePublish("BANNER", b.id, b.isActive)} className="cursor-pointer shrink-0">
                    <Badge variant={b.isActive ? "success" : "muted"}>{b.isActive ? "LIVE" : "DRAFT"}</Badge>
                  </button>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button type="button" onClick={() => setPreviewBanner(b)} className="h-8 px-3 rounded-lg bg-[#D6AD62]/20 text-[#8B6722] font-bold inline-flex items-center gap-1 cursor-pointer">
                    <Eye className="h-3.5 w-3.5" /> Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBannerId(b.id);
                      setBannerForm({
                        title: b.title,
                        subtitle: b.subtitle || "",
                        imageUrl: b.imageUrl,
                        mobileImageUrl: b.mobileImageUrl || "",
                        ctaLabel: b.ctaLabel || "",
                        ctaUrl: b.ctaUrl || "",
                        placement: b.placement,
                        displayOrder: String(b.displayOrder),
                        startAt: toDateInput(b.startAt),
                        endAt: toDateInput(b.endAt),
                        isActive: b.isActive,
                      });
                      setShowBanner(true);
                    }}
                    className="h-8 px-3 rounded-lg bg-[#F3F5F8] font-bold text-[#142B4A] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button type="button" onClick={() => setDeleteState({ kind: "BANNER", id: b.id, label: b.title })} className="h-8 px-3 rounded-lg bg-red-50 font-bold text-red-600 cursor-pointer">
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Coupon Modal */}
      {showCoupon && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <form onSubmit={saveCoupon} className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 my-8 shadow-2xl">
            <h3 className="font-display text-2xl font-bold text-[#142B4A]">{editingCouponId ? "Edit Coupon" : "Create Coupon"}</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label>Coupon Code</Label><Input required disabled={Boolean(editingCouponId)} placeholder="SAVE100" value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} /></div>
              <div><Label>Title</Label><Input required value={couponForm.title} onChange={(e) => setCouponForm({ ...couponForm, title: e.target.value })} /></div>
              <div><Label>Type</Label><Select value={couponForm.discountType} onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value as "PERCENTAGE" | "FIXED_AMOUNT" })}><option value="FIXED_AMOUNT">Fixed Amount (₹)</option><option value="PERCENTAGE">Percentage (%)</option></Select></div>
              <div><Label>Discount Value</Label><Input required type="number" min="1" step="0.01" value={couponForm.discountValue} onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })} /></div>
              <div><Label>Min Order ₹</Label><Input type="number" min="0" value={couponForm.minOrderAmount} onChange={(e) => setCouponForm({ ...couponForm, minOrderAmount: e.target.value })} /></div>
              <div><Label>Max Discount ₹ (opt)</Label><Input type="number" min="0" value={couponForm.maxDiscountAmount} onChange={(e) => setCouponForm({ ...couponForm, maxDiscountAmount: e.target.value })} /></div>
              <div><Label>Total Usage Limit (opt)</Label><Input type="number" min="1" value={couponForm.usageLimitTotal} onChange={(e) => setCouponForm({ ...couponForm, usageLimitTotal: e.target.value })} /></div>
              <div><Label>Limit Per Customer</Label><Input type="number" min="1" value={couponForm.usageLimitPerUser} onChange={(e) => setCouponForm({ ...couponForm, usageLimitPerUser: e.target.value })} /></div>
              <div className="sm:col-span-2">
                <Label>Restrict to Category (optional)</Label>
                <Select value={couponForm.categoryId} onChange={(e) => setCouponForm({ ...couponForm, categoryId: e.target.value })}>
                  <option value="">All Categories</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
              <div><Label>Start Date</Label><Input required type="date" value={couponForm.startAt} onChange={(e) => setCouponForm({ ...couponForm, startAt: e.target.value })} /></div>
              <div><Label>End Date</Label><Input required type="date" value={couponForm.endAt} onChange={(e) => setCouponForm({ ...couponForm, endAt: e.target.value })} /></div>
            </div>
            <div className="flex gap-5 text-xs font-semibold">
              <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={couponForm.membersOnly} onChange={(e) => setCouponForm({ ...couponForm, membersOnly: e.target.checked })} className="accent-[#142B4A]" /> Members Only</label>
              <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={couponForm.isActive} onChange={(e) => setCouponForm({ ...couponForm, isActive: e.target.checked })} className="accent-[#142B4A]" /> Active</label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setShowCoupon(false)} className="h-9 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold cursor-pointer">Save Coupon</button>
            </div>
          </form>
        </div>
      )}

      {/* Promotion Modal */}
      {showPromo && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <form onSubmit={savePromo} className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 my-8 shadow-2xl">
            <h3 className="font-display text-2xl font-bold text-[#142B4A]">{editingPromoId ? "Edit Promotion" : "Create Promotion"}</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2"><Label>Title</Label><Input required value={promoForm.title} onChange={(e) => setPromoForm({ ...promoForm, title: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label>Message</Label><Textarea required value={promoForm.message} onChange={(e) => setPromoForm({ ...promoForm, message: e.target.value })} /></div>
              <div className="sm:col-span-2"><ImageUploadField label="Promotion Image (optional)" value={promoForm.imageUrl} onChange={(url) => setPromoForm({ ...promoForm, imageUrl: url })} /></div>
              <div>
                <Label>Category Specific (optional)</Label>
                <Select value={promoForm.categoryId} onChange={(e) => setPromoForm({ ...promoForm, categoryId: e.target.value })}>
                  <option value="">Store-wide</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
              <div><Label>Priority Order</Label><Input type="number" min="0" value={promoForm.displayOrder} onChange={(e) => setPromoForm({ ...promoForm, displayOrder: e.target.value })} /></div>
              <div><Label>CTA Label</Label><Input value={promoForm.ctaLabel} onChange={(e) => setPromoForm({ ...promoForm, ctaLabel: e.target.value })} /></div>
              <div><Label>CTA URL</Label><Input placeholder="/products" value={promoForm.ctaUrl} onChange={(e) => setPromoForm({ ...promoForm, ctaUrl: e.target.value })} /></div>
              <div><Label>Start Date (opt)</Label><Input type="date" value={promoForm.startAt} onChange={(e) => setPromoForm({ ...promoForm, startAt: e.target.value })} /></div>
              <div><Label>End Date (opt)</Label><Input type="date" value={promoForm.endAt} onChange={(e) => setPromoForm({ ...promoForm, endAt: e.target.value })} /></div>
            </div>
            <div className="flex gap-5 text-xs font-semibold">
              <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={promoForm.isAnnouncement} onChange={(e) => setPromoForm({ ...promoForm, isAnnouncement: e.target.checked })} className="accent-[#142B4A]" /> Top Announcement Bar</label>
              <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={promoForm.isActive} onChange={(e) => setPromoForm({ ...promoForm, isActive: e.target.checked })} className="accent-[#142B4A]" /> Published</label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setShowPromo(false)} className="h-9 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold cursor-pointer">Save Promotion</button>
            </div>
          </form>
        </div>
      )}

      {/* Banner Modal */}
      {showBanner && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <form onSubmit={saveBanner} className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 my-8 shadow-2xl">
            <h3 className="font-display text-2xl font-bold text-[#142B4A] flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-[#D6AD62]" /> {editingBannerId ? "Edit Banner" : "Create Banner"}
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2"><Label>Headline Title</Label><Input required value={bannerForm.title} onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label>Subtitle</Label><Input value={bannerForm.subtitle} onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })} /></div>
              <div className="sm:col-span-2"><ImageUploadField label="Banner Image (Desktop)" value={bannerForm.imageUrl} onChange={(url) => setBannerForm({ ...bannerForm, imageUrl: url })} /></div>
              <div>
                <Label>Placement</Label>
                <Select value={bannerForm.placement} onChange={(e) => setBannerForm({ ...bannerForm, placement: e.target.value as BannerRow["placement"] })}>
                  <option value="HERO">HERO</option>
                  <option value="PROMO_PRIMARY">PROMO_PRIMARY</option>
                  <option value="PROMO_SECONDARY">PROMO_SECONDARY</option>
                  <option value="FLASH_SALE">FLASH_SALE</option>
                  <option value="MEMBERSHIP">MEMBERSHIP</option>
                </Select>
              </div>
              <div><Label>Priority Order</Label><Input type="number" min="0" value={bannerForm.displayOrder} onChange={(e) => setBannerForm({ ...bannerForm, displayOrder: e.target.value })} /></div>
              <div><Label>CTA Label</Label><Input value={bannerForm.ctaLabel} onChange={(e) => setBannerForm({ ...bannerForm, ctaLabel: e.target.value })} /></div>
              <div><Label>CTA URL</Label><Input value={bannerForm.ctaUrl} onChange={(e) => setBannerForm({ ...bannerForm, ctaUrl: e.target.value })} /></div>
              <div><Label>Start Date (opt)</Label><Input type="date" value={bannerForm.startAt} onChange={(e) => setBannerForm({ ...bannerForm, startAt: e.target.value })} /></div>
              <div><Label>End Date (opt)</Label><Input type="date" value={bannerForm.endAt} onChange={(e) => setBannerForm({ ...bannerForm, endAt: e.target.value })} /></div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer"><input type="checkbox" checked={bannerForm.isActive} onChange={(e) => setBannerForm({ ...bannerForm, isActive: e.target.checked })} className="accent-[#142B4A]" /> Published Live</label>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setShowBanner(false)} className="h-9 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold cursor-pointer">Save Banner</button>
            </div>
          </form>
        </div>
      )}

      {/* Live Banner Preview Modal */}
      {previewBanner && (
        <div className="fixed inset-0 z-[70] bg-black/70 flex items-center justify-center p-4" onClick={() => setPreviewBanner(null)}>
          <div className="relative rounded-3xl overflow-hidden max-w-4xl w-full bg-[#142B4A] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <img src={previewBanner.imageUrl} alt={previewBanner.title} className="w-full h-72 sm:h-96 object-cover opacity-80" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#142B4A]/90 via-[#142B4A]/50 to-transparent p-8 sm:p-12 flex flex-col justify-center gap-3 text-white">
              <Badge variant="goldSolid">{previewBanner.placement}</Badge>
              <h3 className="font-display text-2xl sm:text-4xl font-bold max-w-xl">{previewBanner.title}</h3>
              {previewBanner.subtitle && <p className="text-sm text-slate-200 max-w-lg">{previewBanner.subtitle}</p>}
              {previewBanner.ctaLabel && (
                <span className="mt-2 inline-flex h-10 px-6 items-center rounded-xl bg-[#D6AD62] text-[#142B4A] text-xs font-bold w-fit">
                  {previewBanner.ctaLabel}
                </span>
              )}
            </div>
            <button type="button" onClick={() => setPreviewBanner(null)} className="absolute top-4 right-4 h-9 w-9 rounded-full bg-white text-[#142B4A] font-bold cursor-pointer">×</button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteState)}
        title={`Delete ${deleteState?.kind}?`}
        message={`Remove "${deleteState?.label}"? Used coupons are safely deactivated instead of hard-deleted.`}
        confirmLabel="Confirm Delete"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteState(null)}
      />
    </div>
  );
}

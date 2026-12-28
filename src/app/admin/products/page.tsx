"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Upload, Archive, Pencil, Star, Trash2, Palette, ImagePlus } from "lucide-react";
import { formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";

interface ProductImageDraft {
  url: string;
  altText?: string | null;
  isPrimary: boolean;
}

interface ProductVariantDraft {
  id?: string;
  sku: string;
  label: string;
  color: string;
  size: string;
  regularPrice: string;
  memberPrice: string;
  isActive: boolean;
}

interface AdminProduct {
  id: string;
  productCode: string;
  sku: string;
  name: string;
  status: string;
  codEligible?: boolean;
  mrp: string | number;
  regularPrice: string | number;
  memberPrice: string | number;
  category: { id: string; name: string };
  images: { url: string; isPrimary?: boolean }[];
  variants?: { id: string; label: string; color: string | null; sku: string; isActive: boolean }[];
  inventories: { quantityOnHand: number; quantityReserved: number }[];
}

const emptyForm = (categoryId = "") => ({
  productCode: "",
  sku: "",
  categoryId,
  name: "",
  brand: "",
  shortDescription: "",
  description: "",
  mrp: "",
  regularPrice: "",
  memberPrice: "",
  initialStock: "10",
  reorderLevel: "5",
  codEligible: true,
  status: "PUBLISHED",
  isFeatured: false,
  isBestSeller: false,
  isNewArrival: true,
});

export default function AdminProductsPage() {
  const { notify } = useAppContext();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState(emptyForm());
  const [images, setImages] = useState<ProductImageDraft[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [variants, setVariants] = useState<ProductVariantDraft[]>([]);
  const [currentStock, setCurrentStock] = useState<{ onHand: number; reserved: number } | null>(null);
  const [stockDelta, setStockDelta] = useState("");
  const [stockReason, setStockReason] = useState("Stock update from product edit");

  const load = useCallback(async () => {
    const [pRes, cRes] = await Promise.all([
      fetch("/api/v1/admin/products?limit=100"),
      fetch("/api/v1/admin/categories"),
    ]);
    if (pRes.ok) {
      const pj = await pRes.json();
      setProducts(pj.data?.products ?? []);
    }
    if (cRes.ok) {
      const cj = await cRes.json();
      const cats = cj.data?.categories ?? [];
      setCategories(cats);
      setForm((f) => (f.categoryId ? f : { ...f, categoryId: cats[0]?.id || "" }));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyForm(categories[0]?.id || ""));
    setImages([]);
    setImageUrlInput("");
    setVariants([]);
    setCurrentStock(null);
    setStockDelta("");
    setShowModal(true);
  };

  const openEditModal = async (id: string) => {
    setEditingId(id);
    setShowModal(true);
    setLoadingDetail(true);
    setStockDelta("");
    setImageUrlInput("");
    try {
      const res = await fetch(`/api/v1/admin/products/${id}`);
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Could not load product details", "error");
        setShowModal(false);
        return;
      }
      const p = json.data.product;
      setForm({
        productCode: p.productCode || "",
        sku: p.sku || "",
        categoryId: p.categoryId || categories[0]?.id || "",
        name: p.name || "",
        brand: p.brand || "",
        shortDescription: p.shortDescription || "",
        description: p.description || "",
        mrp: String(Number(p.mrp)),
        regularPrice: String(Number(p.regularPrice)),
        memberPrice: String(Number(p.memberPrice)),
        initialStock: "0",
        reorderLevel: String(p.inventories?.[0]?.reorderLevel ?? 5),
        codEligible: p.codEligible !== false,
        status: p.status || "PUBLISHED",
        isFeatured: Boolean(p.isFeatured),
        isBestSeller: Boolean(p.isBestSeller),
        isNewArrival: Boolean(p.isNewArrival),
      });
      setImages(
        (p.images ?? []).map((img: { url: string; altText?: string | null; isPrimary?: boolean }, i: number) => ({
          url: img.url,
          altText: img.altText ?? null,
          isPrimary: img.isPrimary ?? i === 0,
        }))
      );
      setVariants(
        (p.variants ?? [])
          .filter((v: { isActive: boolean }) => v.isActive)
          .map((v: { id: string; sku: string; label: string; color?: string | null; size?: string | null; regularPrice?: unknown; memberPrice?: unknown; isActive: boolean }) => ({
            id: v.id,
            sku: v.sku,
            label: v.label,
            color: v.color || "#142B4A",
            size: v.size || "",
            regularPrice: v.regularPrice !== null && v.regularPrice !== undefined ? String(Number(v.regularPrice)) : "",
            memberPrice: v.memberPrice !== null && v.memberPrice !== undefined ? String(Number(v.memberPrice)) : "",
            isActive: v.isActive,
          }))
      );
      const onHand = (p.inventories ?? []).reduce((a: number, i: { quantityOnHand: number }) => a + i.quantityOnHand, 0);
      const reserved = (p.inventories ?? []).reduce((a: number, i: { quantityReserved: number }) => a + i.quantityReserved, 0);
      setCurrentStock({ onHand, reserved });
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleUploadMultiple = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setUploading(true);
    let added = 0;
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/v1/admin/uploads", { method: "POST", body: fd });
        const json = await res.json();
        if (!res.ok) {
          notify(json.error?.message || `Upload failed for ${file.name}`, "error");
          continue;
        }
        setImages((prev) => [
          ...prev,
          { url: json.data.url, altText: form.name || file.name, isPrimary: prev.length === 0 },
        ]);
        added += 1;
      }
      if (added > 0) {
        notify(`Uploaded ${added} image(s)!`, "success");
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const addImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    setImages((prev) => [
      ...prev,
      { url: trimmed, altText: form.name || null, isPrimary: prev.length === 0 },
    ]);
    setImageUrlInput("");
  };

  const setPrimaryImage = (idx: number) => {
    setImages((prev) => prev.map((img, i) => ({ ...img, isPrimary: i === idx })));
  };

  const removeImage = (idx: number) => {
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (next.length > 0 && !next.some((x) => x.isPrimary)) {
        next[0] = { ...next[0]!, isPrimary: true };
      }
      return next;
    });
  };

  const addVariantRow = () => {
    const suffix = variants.length + 1;
    setVariants((prev) => [
      ...prev,
      {
        sku: form.sku ? `${form.sku.toUpperCase()}-C${suffix}` : `VAR-${suffix}`,
        label: "",
        color: "#142B4A",
        size: "",
        regularPrice: "",
        memberPrice: "",
        isActive: true,
      },
    ]);
  };

  const updateVariant = (idx: number, patch: Partial<ProductVariantDraft>) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  };

  const removeVariant = (idx: number) => {
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAdjustStock = async () => {
    if (!editingId) return;
    const num = Number(stockDelta);
    if (!num || Number.isNaN(num)) {
      notify("Enter a non-zero stock quantity (e.g. 5 or -2).", "error");
      return;
    }
    const res = await fetch("/api/v1/admin/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: editingId,
        movementType: num > 0 ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT",
        quantity: Math.abs(Math.trunc(num)),
        reason: stockReason.trim() || "Manual product stock adjustment",
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Stock adjustment failed", "error");
      return;
    }
    notify("Stock updated successfully!", "success");
    setStockDelta("");
    setCurrentStock((prev) =>
      prev ? { ...prev, onHand: Math.max(0, prev.onHand + Math.trunc(num)) } : prev
    );
    load();
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const preparedImages = images.map((img, i) => ({
        url: img.url,
        altText: img.altText || form.name,
        isPrimary: images.some((x) => x.isPrimary) ? img.isPrimary : i === 0,
        displayOrder: i,
      }));

      const preparedVariants = variants
        .filter((v) => v.label.trim() && v.sku.trim())
        .map((v) => ({
          ...(v.id ? { id: v.id } : {}),
          sku: v.sku.trim().toUpperCase(),
          label: v.label.trim(),
          color: v.color.trim() || null,
          size: v.size.trim() || null,
          regularPrice: v.regularPrice ? Number(v.regularPrice) : null,
          memberPrice: v.memberPrice ? Number(v.memberPrice) : null,
          isActive: true,
        }));

      const payload = {
        ...form,
        brand: form.brand.trim() || null,
        shortDescription: form.shortDescription.trim() || null,
        mrp: Number(form.mrp),
        regularPrice: Number(form.regularPrice),
        memberPrice: Number(form.memberPrice),
        initialStock: Number(form.initialStock || 0),
        reorderLevel: Number(form.reorderLevel || 5),
        images: preparedImages,
        variants: preparedVariants,
      };

      const url = editingId ? `/api/v1/admin/products/${editingId}` : "/api/v1/admin/products";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Could not save product", "error");
        return;
      }
      notify(
        editingId
          ? `Updated ${json.data.product.productCode}`
          : `Created ${json.data.product.productCode}`,
        "success"
      );
      setShowModal(false);
      load();
    } finally {
      setSaving(false);
    }
  };

  const archiveProduct = async (id: string) => {
    if (!confirm("Archive this product? It will be hidden from the store while keeping order history intact.")) return;
    const res = await fetch(`/api/v1/admin/products/${id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Product archived", "info");
      load();
    }
  };

  const deleteProductPermanently = async (p: AdminProduct) => {
    if (
      !confirm(
        `Permanently delete "${p.name}" (${p.productCode})?\n\nThis removes the product, its images, colours, and stock from the store forever and cannot be undone.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/v1/admin/products/${p.id}?permanent=true`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok) {
      notify(
        json.error?.message || "Could not permanently delete product.",
        "error"
      );
      return;
    }
    notify(`Permanently deleted ${p.productCode}`, "success");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#142B4A]">
            Product Catalogue ({products.length})
          </h2>
          <p className="text-xs text-[#5C6777]">
            Create &amp; edit products with multiple images, colours/variants, dual pricing &amp; stock.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="h-10 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-2 hover:bg-[#1E3E69] cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Product
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3 font-bold">Product</th>
              <th className="px-4 py-3 font-bold">Code / SKU</th>
              <th className="px-4 py-3 font-bold">Category</th>
              <th className="px-4 py-3 font-bold">MRP / Reg / Member</th>
              <th className="px-4 py-3 font-bold">Avail Stock</th>
              <th className="px-4 py-3 font-bold">Status</th>
              <th className="px-4 py-3 font-bold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((p) => {
              const onHand = p.inventories.reduce((a, i) => a + i.quantityOnHand, 0);
              const reserved = p.inventories.reduce((a, i) => a + i.quantityReserved, 0);
              const avail = Math.max(0, onHand - reserved);
              const activeVariants = (p.variants ?? []).filter((v) => v.isActive);
              return (
                <tr key={p.id} className="hover:bg-[#F3F5F8]/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={p.images[0]?.url || "/images/handbag-tan.jpg"}
                        alt=""
                        className="h-10 w-10 rounded-lg object-cover bg-[#F3F5F8] shrink-0"
                      />
                      <div className="space-y-0.5">
                        <span className="font-bold text-[#142B4A] block">{p.name}</span>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[#5C6777]">
                          <span>{p.images.length} img{p.images.length === 1 ? "" : "s"}</span>
                          <span>•</span>
                          <span
                            className={
                              p.codEligible === false
                                ? "font-bold text-amber-700"
                                : "font-semibold text-emerald-700"
                            }
                          >
                            {p.codEligible === false ? "Prepaid Only" : "COD Eligible"}
                          </span>
                          {activeVariants.length > 0 && (
                            <span className="inline-flex items-center gap-1">
                              • {activeVariants.length} colour{activeVariants.length === 1 ? "" : "s"}:
                              {activeVariants.slice(0, 5).map((v) => (
                                <span
                                  key={v.id}
                                  title={v.label}
                                  className="inline-block h-2.5 w-2.5 rounded-full border border-slate-300"
                                  style={{ backgroundColor: v.color || "#CBD5E1" }}
                                />
                              ))}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[#5C6777]">
                    {p.productCode}
                    <br />
                    <span className="text-[10px]">{p.sku}</span>
                  </td>
                  <td className="px-4 py-3">{p.category.name}</td>
                  <td className="px-4 py-3 font-semibold whitespace-nowrap">
                    <span className="text-slate-400 line-through mr-1">{formatINR(p.mrp)}</span>
                    <span className="text-[#142B4A] mr-1">{formatINR(p.regularPrice)}</span>
                    <span className="text-[#8B6722]">({formatINR(p.memberPrice)})</span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Badge variant={avail === 0 ? "danger" : avail <= 5 ? "warning" : "success"}>
                      {avail} ({reserved} rsv)
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={p.status === "PUBLISHED" ? "navy" : "muted"}>
                      {p.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-3">
                    <button
                      type="button"
                      onClick={() => openEditModal(p.id)}
                      className="text-[#142B4A] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => archiveProduct(p.id)}
                      className="text-amber-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Archive className="h-3.5 w-3.5" /> Archive
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProductPermanently(p)}
                      className="text-red-600 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Product Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <form
            onSubmit={saveProduct}
            className="bg-white rounded-3xl max-w-3xl w-full p-6 space-y-5 my-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-2xl font-bold text-[#142B4A]">
                {editingId ? "Edit Product" : "Create Product"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-2xl font-bold text-slate-400 hover:text-[#142B4A] cursor-pointer"
              >
                ×
              </button>
            </div>

            {loadingDetail ? (
              <p className="py-12 text-center text-sm text-[#5C6777]">Loading product details…</p>
            ) : (
              <>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <Label>Product Name</Label>
                    <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div>
                    <Label>Category</Label>
                    <Select required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </Select>
                  </div>
                  <div>
                    <Label>Product Code</Label>
                    <Input required placeholder="CA-BG-011" value={form.productCode} onChange={(e) => setForm({ ...form, productCode: e.target.value })} />
                  </div>
                  <div>
                    <Label>SKU</Label>
                    <Input required placeholder="CA-BG-011-BLK" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
                  </div>
                  <div>
                    <Label>Brand (optional)</Label>
                    <Input placeholder="Chirala Select" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
                  </div>
                  <div>
                    <Label>Status</Label>
                    <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                      <option value="PUBLISHED">PUBLISHED</option>
                      <option value="DRAFT">DRAFT</option>
                      <option value="ARCHIVED">ARCHIVED</option>
                    </Select>
                  </div>
                  <div>
                    <Label>Payment Mode (COD / Prepaid)</Label>
                    <Select
                      value={form.codEligible ? "COD_AND_PREPAID" : "PREPAID_ONLY"}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          codEligible: e.target.value === "COD_AND_PREPAID",
                        })
                      }
                    >
                      <option value="COD_AND_PREPAID">COD &amp; Prepaid Eligible</option>
                      <option value="PREPAID_ONLY">Prepaid Only (No COD)</option>
                    </Select>
                  </div>
                  <div>
                    <Label>MRP (₹)</Label>
                    <Input required type="number" min="1" step="0.01" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} />
                  </div>
                  <div>
                    <Label>Regular Price (₹)</Label>
                    <Input required type="number" min="1" step="0.01" value={form.regularPrice} onChange={(e) => setForm({ ...form, regularPrice: e.target.value })} />
                  </div>
                  <div>
                    <Label>Member Price (₹)</Label>
                    <Input required type="number" min="1" step="0.01" value={form.memberPrice} onChange={(e) => setForm({ ...form, memberPrice: e.target.value })} />
                  </div>
                  {!editingId ? (
                    <div>
                      <Label>Opening Stock</Label>
                      <Input required type="number" min="0" value={form.initialStock} onChange={(e) => setForm({ ...form, initialStock: e.target.value })} />
                    </div>
                  ) : (
                    <div className="rounded-xl bg-[#F3F5F8] p-2.5 flex flex-col justify-center">
                      <span className="text-[10px] font-bold uppercase text-[#5C6777]">Current Stock</span>
                      <span className="text-sm font-extrabold text-[#142B4A]">
                        {currentStock ? `${Math.max(0, currentStock.onHand - currentStock.reserved)} available (${currentStock.onHand} on hand, ${currentStock.reserved} reserved)` : "—"}
                      </span>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <Label>Short Description (optional)</Label>
                    <Input value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} placeholder="One-line summary shown under product title" />
                  </div>
                  <div className="sm:col-span-2">
                    <Label>Description</Label>
                    <Textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                  </div>
                </div>

                {/* Quick Stock Adjustment in Edit Mode */}
                {editingId && (
                  <div className="rounded-2xl border border-slate-200 bg-[#F3F5F8]/60 p-4 space-y-2">
                    <p className="text-xs font-bold text-[#142B4A]">Quick Stock Adjustment (adds to audit trail)</p>
                    <div className="flex flex-wrap gap-2 items-center">
                      <Input
                        type="number"
                        placeholder="e.g. 5 or -2"
                        value={stockDelta}
                        onChange={(e) => setStockDelta(e.target.value)}
                        className="w-32"
                      />
                      <Input
                        placeholder="Reason"
                        value={stockReason}
                        onChange={(e) => setStockReason(e.target.value)}
                        className="flex-1 min-w-[180px]"
                      />
                      <button
                        type="button"
                        onClick={handleAdjustStock}
                        className="h-10 px-4 rounded-xl bg-[#D6AD62] text-[#142B4A] text-xs font-bold cursor-pointer hover:bg-[#E8CA8C]"
                      >
                        Apply Stock
                      </button>
                    </div>
                  </div>
                )}

                {/* Visibility Flags */}
                <div className="flex flex-wrap gap-5 text-xs font-semibold text-[#142B4A]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} className="accent-[#142B4A]" />
                    Featured
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.isBestSeller} onChange={(e) => setForm({ ...form, isBestSeller: e.target.checked })} className="accent-[#142B4A]" />
                    Best Seller
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.isNewArrival} onChange={(e) => setForm({ ...form, isNewArrival: e.target.checked })} className="accent-[#142B4A]" />
                    New Arrival
                  </label>
                </div>

                {/* Multiple Images Manager */}
                <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-[#142B4A] flex items-center gap-1.5">
                      <ImagePlus className="h-4 w-4 text-[#B58B3F]" />
                      Product Images ({images.length})
                    </h4>
                    <label className="h-9 px-3.5 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#1E3E69]">
                      <Upload className="h-3.5 w-3.5" />
                      {uploading ? "Uploading…" : "Upload Image(s)"}
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleUploadMultiple}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="flex gap-2">
                    <Input
                      placeholder="Or paste image URL (https://... or /images/...)"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      className="flex-1"
                    />
                    <button
                      type="button"
                      onClick={addImageUrl}
                      className="h-10 px-4 rounded-xl border border-slate-200 bg-[#F3F5F8] text-xs font-bold text-[#142B4A] hover:bg-slate-200 cursor-pointer"
                    >
                      Add URL
                    </button>
                  </div>

                  {images.length === 0 ? (
                    <p className="text-[11px] text-[#5C6777]">No images added yet. You can upload multiple photos at once.</p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {images.map((img, i) => (
                        <div
                          key={`${img.url}-${i}`}
                          className={`relative rounded-xl border overflow-hidden bg-[#F3F5F8] ${
                            img.isPrimary ? "border-[#D6AD62] ring-2 ring-[#D6AD62]/40" : "border-slate-200"
                          }`}
                        >
                          <img src={img.url} alt="" className="h-24 w-full object-cover" />
                          <div className="p-1.5 flex items-center justify-between gap-1 bg-white">
                            <button
                              type="button"
                              onClick={() => setPrimaryImage(i)}
                              className={`text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer ${
                                img.isPrimary ? "text-[#8B6722]" : "text-[#5C6777] hover:text-[#142B4A]"
                              }`}
                            >
                              <Star className={`h-3 w-3 ${img.isPrimary ? "fill-[#D6AD62] text-[#D6AD62]" : ""}`} />
                              {img.isPrimary ? "Primary" : "Set main"}
                            </button>
                            <button
                              type="button"
                              onClick={() => removeImage(i)}
                              className="text-red-600 hover:bg-red-50 rounded p-0.5 cursor-pointer"
                              aria-label="Remove image"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Colours & Variants Manager */}
                <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-[#142B4A] flex items-center gap-1.5">
                        <Palette className="h-4 w-4 text-[#B58B3F]" />
                        Colours &amp; Variants ({variants.length})
                      </h4>
                      <p className="text-[11px] text-[#5C6777]">
                        Add colours (e.g. Maroon, Navy, Tan). Optional price overrides; shares main product stock automatically.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addVariantRow}
                      className="h-9 px-3.5 rounded-xl border border-[#142B4A] text-[#142B4A] text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#F3F5F8]"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Colour
                    </button>
                  </div>

                  {variants.length === 0 ? (
                    <p className="text-[11px] text-[#5C6777]">No colours added yet (optional).</p>
                  ) : (
                    <div className="space-y-2.5">
                      {variants.map((v, idx) => (
                        <div
                          key={v.id || `new-${idx}`}
                          className="grid sm:grid-cols-12 gap-2 items-end rounded-xl bg-[#F3F5F8] p-3"
                        >
                          <div className="sm:col-span-3">
                            <Label>Colour / Label</Label>
                            <Input
                              required
                              placeholder="e.g. Maroon"
                              value={v.label}
                              onChange={(e) => updateVariant(idx, { label: e.target.value })}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Label>Swatch</Label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="color"
                                value={/^#[0-9a-fA-F]{6}$/.test(v.color) ? v.color : "#142B4A"}
                                onChange={(e) => updateVariant(idx, { color: e.target.value })}
                                className="h-10 w-10 rounded-lg border border-slate-200 cursor-pointer shrink-0 bg-white p-0.5"
                              />
                              <Input
                                placeholder="#7F1D1D"
                                value={v.color}
                                onChange={(e) => updateVariant(idx, { color: e.target.value })}
                              />
                            </div>
                          </div>
                          <div className="sm:col-span-2">
                            <Label>Size (opt)</Label>
                            <Input
                              placeholder="M / L / Free"
                              value={v.size}
                              onChange={(e) => updateVariant(idx, { size: e.target.value })}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Label>SKU</Label>
                            <Input
                              required
                              placeholder="CA-HB-MAR"
                              value={v.sku}
                              onChange={(e) => updateVariant(idx, { sku: e.target.value })}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Label>Reg ₹ (opt)</Label>
                            <Input
                              type="number"
                              min="1"
                              placeholder="Override"
                              value={v.regularPrice}
                              onChange={(e) => updateVariant(idx, { regularPrice: e.target.value })}
                            />
                          </div>
                          <div className="sm:col-span-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => removeVariant(idx)}
                              className="h-10 w-10 rounded-xl bg-white border border-red-200 text-red-600 flex items-center justify-center hover:bg-red-50 cursor-pointer"
                              aria-label="Remove colour"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="h-10 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-10 px-6 rounded-xl bg-[#142B4A] text-white text-xs font-bold hover:bg-[#1E3E69] disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? "Saving…" : editingId ? "Save Changes" : "Save & Publish Product"}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}
    </div>
  );
}

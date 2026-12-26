"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Upload, Archive } from "lucide-react";
import { formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";

interface AdminProduct {
  id: string;
  productCode: string;
  sku: string;
  name: string;
  status: string;
  mrp: string | number;
  regularPrice: string | number;
  memberPrice: string | number;
  category: { id: string; name: string };
  images: { url: string }[];
  inventories: { quantityOnHand: number; quantityReserved: number }[];
}

export default function AdminProductsPage() {
  const { notify } = useAppContext();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    productCode: "",
    sku: "",
    categoryId: "",
    name: "",
    shortDescription: "",
    description: "",
    mrp: "",
    regularPrice: "",
    memberPrice: "",
    initialStock: "10",
    reorderLevel: "5",
    status: "PUBLISHED",
    imageUrl: "",
  });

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

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/admin/uploads", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Upload failed", "error");
        return;
      }
      setForm((f) => ({ ...f, imageUrl: json.data.url }));
      notify("Image uploaded securely!", "success");
    } finally {
      setUploading(false);
    }
  };

  const createProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        mrp: Number(form.mrp),
        regularPrice: Number(form.regularPrice),
        memberPrice: Number(form.memberPrice),
        initialStock: Number(form.initialStock),
        reorderLevel: Number(form.reorderLevel),
        images: form.imageUrl ? [{ url: form.imageUrl, isPrimary: true, displayOrder: 0 }] : [],
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Could not create product", "error");
      return;
    }
    notify(`Created ${json.data.product.productCode}`, "success");
    setShowModal(false);
    setForm({
      productCode: "",
      sku: "",
      categoryId: categories[0]?.id || "",
      name: "",
      shortDescription: "",
      description: "",
      mrp: "",
      regularPrice: "",
      memberPrice: "",
      initialStock: "10",
      reorderLevel: "5",
      status: "PUBLISHED",
      imageUrl: "",
    });
    load();
  };

  const archiveProduct = async (id: string) => {
    if (!confirm("Archive this product? Historical orders will remain intact.")) return;
    const res = await fetch(`/api/v1/admin/products/${id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Product archived", "info");
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#142B4A]">
            Product Catalogue ({products.length})
          </h2>
          <p className="text-xs text-[#5C6777]">
            Manage SKUs, dual Regular/Member pricing, images &amp; opening stock.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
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
              return (
                <tr key={p.id} className="hover:bg-[#F3F5F8]/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={p.images[0]?.url || "/images/handbag-tan.jpg"}
                        alt=""
                        className="h-10 w-10 rounded-lg object-cover bg-[#F3F5F8]"
                      />
                      <span className="font-bold text-[#142B4A]">{p.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[#5C6777]">
                    {p.productCode}
                    <br />
                    <span className="text-[10px]">{p.sku}</span>
                  </td>
                  <td className="px-4 py-3">{p.category.name}</td>
                  <td className="px-4 py-3 font-semibold">
                    <span className="text-slate-400 line-through mr-1">{formatINR(p.mrp)}</span>
                    <span className="text-[#142B4A] mr-1">{formatINR(p.regularPrice)}</span>
                    <span className="text-[#8B6722]">({formatINR(p.memberPrice)})</span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={avail === 0 ? "danger" : avail <= 5 ? "warning" : "success"}>
                      {avail} ({reserved} rsv)
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={p.status === "PUBLISHED" ? "navy" : "muted"}>
                      {p.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => archiveProduct(p.id)}
                      className="text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Archive className="h-3.5 w-3.5" /> Archive
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add Product Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={createProduct}
            className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-4 my-8 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-[#142B4A]">
                Create Product
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-xl font-bold text-slate-400 cursor-pointer">×</button>
            </div>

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
                <Label>MRP (₹)</Label>
                <Input required type="number" min="1" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} />
              </div>
              <div>
                <Label>Regular Price (₹)</Label>
                <Input required type="number" min="1" value={form.regularPrice} onChange={(e) => setForm({ ...form, regularPrice: e.target.value })} />
              </div>
              <div>
                <Label>Member Price (₹)</Label>
                <Input required type="number" min="1" value={form.memberPrice} onChange={(e) => setForm({ ...form, memberPrice: e.target.value })} />
              </div>
              <div>
                <Label>Opening Stock</Label>
                <Input required type="number" min="0" value={form.initialStock} onChange={(e) => setForm({ ...form, initialStock: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <Label>Description</Label>
                <Textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="sm:col-span-2 flex items-center gap-3">
                <div className="flex-1">
                  <Label>Image URL or Upload</Label>
                  <Input placeholder="/images/handbag-tan.jpg" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
                </div>
                <label className="mt-5 h-10 px-4 rounded-xl border border-slate-200 bg-[#F3F5F8] text-xs font-bold text-[#142B4A] inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-200">
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? "Uploading…" : "Upload"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleUpload} className="hidden" />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setShowModal(false)} className="h-10 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="h-10 px-6 rounded-xl bg-[#142B4A] text-white text-xs font-bold hover:bg-[#1E3E69] cursor-pointer">
                Save &amp; Publish Product
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

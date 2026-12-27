"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FolderTree, Plus, Pencil, Trash2, Search, ArrowUp, ArrowDown, PackagePlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { ImageUploadField } from "@/components/admin/image-upload-field";

interface CategoryRow {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  isFeatured: boolean;
  parent?: { id: string; name: string } | null;
  _count: { products: number; children: number };
}

interface ProductBrief {
  id: string;
  name: string;
  productCode: string;
  category?: { id: string; name: string };
}

const emptyCat = () => ({
  name: "",
  slug: "",
  parentId: "",
  description: "",
  imageUrl: "",
  displayOrder: "0",
  isActive: true,
  isFeatured: false,
});

export default function AdminCategoriesPage() {
  const { notify } = useAppContext();
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyCat());

  // Product assignment modal
  const [assignCat, setAssignCat] = useState<CategoryRow | null>(null);
  const [allProducts, setAllProducts] = useState<ProductBrief[]>([]);
  const [pickedProductIds, setPickedProductIds] = useState<string[]>([]);
  const [assignBusy, setAssignBusy] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<CategoryRow | null>(null);
  const [reassignTo, setReassignTo] = useState("");
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set("q", q.trim());
      if (statusFilter !== "ALL") sp.set("status", statusFilter);
      const res = await fetch(`/api/v1/admin/categories?${sp.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Could not load categories", "error");
        return;
      }
      setCategories(json.data?.categories ?? []);
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyCat(), displayOrder: String(categories.length + 1) });
    setShowModal(true);
  };

  const openEdit = (c: CategoryRow) => {
    setEditingId(c.id);
    setForm({
      name: c.name,
      slug: c.slug,
      parentId: c.parentId || "",
      description: c.description || "",
      imageUrl: c.imageUrl || "",
      displayOrder: String(c.displayOrder),
      isActive: c.isActive,
      isFeatured: c.isFeatured,
    });
    setShowModal(true);
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim() || undefined,
        parentId: form.parentId || null,
        description: form.description.trim() || null,
        imageUrl: form.imageUrl.trim() || null,
        displayOrder: Number(form.displayOrder) || 0,
        isActive: form.isActive,
        isFeatured: form.isFeatured,
      };
      const url = editingId ? `/api/v1/admin/categories/${editingId}` : "/api/v1/admin/categories";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Failed to save category", "error");
        return;
      }
      notify(editingId ? `Updated "${form.name}"` : `Created "${form.name}"`, "success");
      setShowModal(false);
      load();
    } finally {
      setSaving(false);
    }
  };

  const nudgeOrder = async (c: CategoryRow, delta: number) => {
    const nextOrder = Math.max(0, c.displayOrder + delta);
    const res = await fetch(`/api/v1/admin/categories/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayOrder: nextOrder }),
    });
    if (res.ok) {
      notify(`Order updated for ${c.name}`, "success");
      load();
    }
  };

  const toggleActive = async (c: CategoryRow) => {
    const res = await fetch(`/api/v1/admin/categories/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    if (res.ok) {
      notify(`${c.name} marked ${!c.isActive ? "ACTIVE" : "INACTIVE"}`, "info");
      load();
    }
  };

  const openAssignModal = async (c: CategoryRow) => {
    setAssignCat(c);
    const res = await fetch("/api/v1/admin/products?limit=200");
    if (res.ok) {
      const j = await res.json();
      const list: ProductBrief[] = j.data?.products ?? [];
      setAllProducts(list);
      setPickedProductIds(list.filter((p) => p.category?.id === c.id).map((p) => p.id));
    }
  };

  const saveProductAssignments = async () => {
    if (!assignCat || pickedProductIds.length === 0) {
      notify("Select at least one product to assign.", "error");
      return;
    }
    setAssignBusy(true);
    try {
      const res = await fetch(`/api/v1/admin/categories/${assignCat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignProductIds: pickedProductIds }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Assignment failed", "error");
        return;
      }
      notify(`Assigned ${pickedProductIds.length} product(s) to ${assignCat.name}`, "success");
      setAssignCat(null);
      load();
    } finally {
      setAssignBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const qs = reassignTo ? `?reassignTo=${encodeURIComponent(reassignTo)}` : "";
      const res = await fetch(`/api/v1/admin/categories/${deleteTarget.id}${qs}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Delete failed", "error");
        return;
      }
      notify(`Deleted category "${deleteTarget.name}"`, "success");
      setDeleteTarget(null);
      setReassignTo("");
      load();
    } finally {
      setDeleting(false);
    }
  };

  const parentChoices = categories.filter((c) => !c.parentId && c.id !== editingId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#142B4A] flex items-center gap-2">
            <FolderTree className="h-5 w-5 text-[#D6AD62]" /> Categories &amp; Subcategories
          </h2>
          <p className="text-xs text-[#5C6777]">
            Full hierarchy CRUD, image uploads, sorting priority, status toggles &amp; product assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="h-10 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-2 hover:bg-[#1E3E69] cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Category
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Search categories or slugs..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9 bg-white"
          />
        </div>
        <div className="w-40">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </Select>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3 font-bold">Category</th>
              <th className="px-4 py-3 font-bold">Parent</th>
              <th className="px-4 py-3 font-bold">Products / Subcats</th>
              <th className="px-4 py-3 font-bold">Sort Order</th>
              <th className="px-4 py-3 font-bold">Status</th>
              <th className="px-4 py-3 font-bold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-[#5C6777]">Loading categories…</td></tr>
            ) : categories.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-[#5C6777]">No categories found.</td></tr>
            ) : (
              categories.map((c) => (
                <tr key={c.id} className="hover:bg-[#F3F5F8]/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={c.imageUrl || "/images/handbag-tan.jpg"}
                        alt=""
                        className="h-10 w-10 rounded-lg object-cover bg-[#F3F5F8] shrink-0"
                      />
                      <div>
                        <p className="font-bold text-[#142B4A]">
                          {c.parentId ? "↳ " : ""}{c.name}
                          {c.isFeatured && <span className="ml-1.5 text-[10px] text-[#8B6722]">★ Featured</span>}
                        </p>
                        <p className="font-mono text-[10px] text-[#5C6777]">{c.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#5C6777]">{c.parent?.name || "Top-level"}</td>
                  <td className="px-4 py-3">
                    <span className="font-bold text-[#142B4A]">{c._count.products}</span> products • {c._count.children} sub
                  </td>
                  <td className="px-4 py-3">
                    <div className="inline-flex items-center gap-1.5">
                      <span className="font-mono font-bold w-6 text-center">{c.displayOrder}</span>
                      <button type="button" onClick={() => nudgeOrder(c, -1)} className="p-1 rounded bg-[#F3F5F8] hover:bg-slate-200 cursor-pointer" title="Move up"><ArrowUp className="h-3 w-3" /></button>
                      <button type="button" onClick={() => nudgeOrder(c, 1)} className="p-1 rounded bg-[#F3F5F8] hover:bg-slate-200 cursor-pointer" title="Move down"><ArrowDown className="h-3 w-3" /></button>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => toggleActive(c)} className="cursor-pointer">
                      <Badge variant={c.isActive ? "success" : "muted"}>
                        {c.isActive ? "ACTIVE" : "INACTIVE"}
                      </Badge>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-2.5">
                    <button type="button" onClick={() => openAssignModal(c)} className="text-[#8B6722] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer">
                      <PackagePlus className="h-3.5 w-3.5" /> Assign
                    </button>
                    <button type="button" onClick={() => openEdit(c)} className="text-[#142B4A] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer">
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button type="button" onClick={() => { setDeleteTarget(c); setReassignTo(""); }} className="text-red-600 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer">
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Category Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <form onSubmit={saveCategory} className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 my-8 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-2xl font-bold text-[#142B4A]">
                {editingId ? "Edit Category" : "Create Category / Subcategory"}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-2xl font-bold text-slate-400 cursor-pointer">×</button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label>Category Name</Label>
                <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <Label>Slug (auto if blank)</Label>
                <Input placeholder="handbags-wallets" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
              </div>
              <div>
                <Label>Parent Category (optional)</Label>
                <Select value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
                  <option value="">Top-Level Category</option>
                  {parentChoices.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Sort Order</Label>
                <Input type="number" min="0" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <Label>Description</Label>
                <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <ImageUploadField label="Category Image" value={form.imageUrl} onChange={(url) => setForm({ ...form, imageUrl: url })} />
              </div>
            </div>
            <div className="flex flex-wrap gap-5 text-xs font-semibold text-[#142B4A]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="accent-[#142B4A]" /> Active
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} className="accent-[#142B4A]" /> Featured on Homepage
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setShowModal(false)} className="h-10 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="h-10 px-6 rounded-xl bg-[#142B4A] text-white text-xs font-bold hover:bg-[#1E3E69] cursor-pointer disabled:opacity-50">
                {saving ? "Saving…" : editingId ? "Save Category" : "Create Category"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Product Assignment Modal */}
      {assignCat && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 my-8 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-xl font-bold text-[#142B4A]">
                Assign Products to “{assignCat.name}”
              </h3>
              <button type="button" onClick={() => setAssignCat(null)} className="text-2xl font-bold text-slate-400 cursor-pointer">×</button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
              {allProducts.map((p) => {
                const checked = pickedProductIds.includes(p.id);
                return (
                  <label key={p.id} className="flex items-center gap-3 px-3 py-2.5 text-xs hover:bg-[#F3F5F8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setPickedProductIds((prev) =>
                          prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                        )
                      }
                      className="accent-[#142B4A]"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-[#142B4A] truncate">{p.name}</p>
                      <p className="text-[10px] text-[#5C6777] font-mono">{p.productCode} • Current: {p.category?.name || "—"}</p>
                    </div>
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setAssignCat(null)} className="h-9 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer">Cancel</button>
              <button type="button" disabled={assignBusy} onClick={saveProductAssignments} className="h-9 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                {assignBusy ? "Assigning…" : `Assign ${pickedProductIds.length} Selected`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation + Optional Product Reassignment */}
      {deleteTarget && deleteTarget._count.products > 0 ? (
        <div className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-bold text-base text-[#142B4A]">Reassign Products Before Deleting</h3>
            <p className="text-xs text-[#5C6777]">
              “{deleteTarget.name}” has <strong>{deleteTarget._count.products}</strong> assigned product(s). Pick another category to move them into before deleting.
            </p>
            <div>
              <Label>Move Products To</Label>
              <Select value={reassignTo} onChange={(e) => setReassignTo(e.target.value)}>
                <option value="">Select target category...</option>
                {categories.filter((c) => c.id !== deleteTarget.id).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setDeleteTarget(null)} className="h-9 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer">Cancel</button>
              <button type="button" disabled={!reassignTo || deleting} onClick={confirmDelete} className="h-9 px-5 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                {deleting ? "Deleting…" : "Move & Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Category?"
          message={`Delete "${deleteTarget?.name}" permanently? Subcategories must be removed or reassigned first.`}
          confirmLabel="Delete Category"
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

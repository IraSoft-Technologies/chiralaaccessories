"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Zap, Plus, Search, Trash2, CheckSquare, Percent } from "lucide-react";
import { formatINR, formatISTDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";

interface AdminProductOption {
  id: string;
  name: string;
  productCode: string;
  sku: string;
  mrp: string | number;
  regularPrice: string | number;
  memberPrice: string | number;
  status: string;
  images: { url: string }[];
  inventories: { quantityOnHand: number; quantityReserved: number }[];
}

interface FlashSaleItemRow {
  id: string;
  productId: string;
  flashPrice: string | number;
  memberFlashPrice?: string | number | null;
  maxQuantity: number;
  reservedQuantity: number;
  soldQuantity: number;
  isActive: boolean;
  product: {
    id: string;
    name: string;
    productCode: string;
    regularPrice: string | number;
    memberPrice?: string | number;
    images?: { url: string }[];
  };
}

interface FlashSale {
  id: string;
  name: string;
  status: string;
  startAt: string;
  endAt: string;
  items: FlashSaleItemRow[];
}

interface SelectedDraft {
  flashPrice: string;
  memberFlashPrice: string;
  maxQuantity: string;
}

function toLocalDatetimeInput(date: Date): string {
  const tzOffsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - tzOffsetMs).toISOString().slice(0, 16);
}

function getAvailableStock(p: AdminProductOption): number {
  const onHand = p.inventories.reduce((a, i) => a + i.quantityOnHand, 0);
  const reserved = p.inventories.reduce((a, i) => a + i.quantityReserved, 0);
  return Math.max(0, onHand - reserved);
}

function BulkProductPicker({
  products,
  selected,
  onChange,
}: {
  products: AdminProductOption[];
  selected: Record<string, SelectedDraft>;
  onChange: React.Dispatch<React.SetStateAction<Record<string, SelectedDraft>>>;
}) {
  const [search, setSearch] = useState("");
  const [bulkPercent, setBulkPercent] = useState("15");
  const [bulkQty, setBulkQty] = useState("10");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => p.status !== "ARCHIVED");
    if (!q) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.productCode.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
    );
  }, [products, search]);

  const selectedIds = Object.keys(selected);

  const toggleProduct = (p: AdminProductOption) => {
    onChange((prev) => {
      if (prev[p.id]) {
        const next = { ...prev };
        delete next[p.id];
        return next;
      }
      const reg = Number(p.regularPrice);
      const suggestedFlash = Math.max(1, Math.round(reg * 0.9));
      const avail = getAvailableStock(p);
      return {
        ...prev,
        [p.id]: {
          flashPrice: String(suggestedFlash),
          memberFlashPrice: "",
          maxQuantity: String(avail > 0 ? Math.min(avail, 10) : 5),
        },
      };
    });
  };

  const selectAllVisible = () => {
    onChange((prev) => {
      const next = { ...prev };
      for (const p of filtered) {
        if (!next[p.id]) {
          const reg = Number(p.regularPrice);
          const avail = getAvailableStock(p);
          next[p.id] = {
            flashPrice: String(Math.max(1, Math.round(reg * 0.9))),
            memberFlashPrice: "",
            maxQuantity: String(avail > 0 ? Math.min(avail, 10) : 5),
          };
        }
      }
      return next;
    });
  };

  const clearSelection = () => onChange({});

  const applyBulkPercent = () => {
    const pct = Number(bulkPercent);
    if (Number.isNaN(pct) || pct <= 0 || pct >= 95) return;
    onChange((prev) => {
      const next = { ...prev };
      for (const p of products) {
        if (!next[p.id]) continue;
        const discounted = Math.max(1, Math.round(Number(p.regularPrice) * (1 - pct / 100)));
        next[p.id] = { ...next[p.id]!, flashPrice: String(discounted) };
      }
      return next;
    });
  };

  const applyBulkQty = () => {
    const qty = Math.trunc(Number(bulkQty));
    if (!qty || qty <= 0) return;
    onChange((prev) => {
      const next = { ...prev };
      for (const id of Object.keys(next)) {
        next[id] = { ...next[id]!, maxQuantity: String(qty) };
      }
      return next;
    });
  };

  const updateRow = (id: string, patch: Partial<SelectedDraft>) => {
    onChange((prev) =>
      prev[id] ? { ...prev, [id]: { ...prev[id]!, ...patch } } : prev
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Search products by name, code, or SKU..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-9 text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="goldSolid">{selectedIds.length} Selected</Badge>
          <button
            type="button"
            onClick={selectAllVisible}
            className="h-8 px-3 rounded-lg bg-[#F3F5F8] text-[#142B4A] text-[11px] font-bold inline-flex items-center gap-1 hover:bg-slate-200 cursor-pointer"
          >
            <CheckSquare className="h-3 w-3" /> Select Visible
          </button>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={clearSelection}
              className="h-8 px-3 rounded-lg text-red-600 text-[11px] font-semibold hover:bg-red-50 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Bulk Price / Quantity Quick Apply */}
      {selectedIds.length > 0 && (
        <div className="rounded-xl bg-[#142B4A]/5 border border-[#142B4A]/15 p-3 flex flex-wrap items-center gap-3 text-xs">
          <span className="font-bold text-[#142B4A] inline-flex items-center gap-1">
            <Percent className="h-3.5 w-3.5 text-[#8B6722]" /> Bulk Apply to {selectedIds.length}:
          </span>
          <div className="flex items-center gap-1.5">
            <Input
              type="number"
              min="1"
              max="90"
              value={bulkPercent}
              onChange={(e) => setBulkPercent(e.target.value)}
              className="w-16 h-8 text-xs"
            />
            <span className="text-[#5C6777]">% off Reg</span>
            <button
              type="button"
              onClick={applyBulkPercent}
              className="h-8 px-2.5 rounded-lg bg-[#D6AD62] text-[#142B4A] text-[11px] font-bold cursor-pointer hover:bg-[#E8CA8C]"
            >
              Apply %
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[#5C6777]">Qty Cap</span>
            <Input
              type="number"
              min="1"
              value={bulkQty}
              onChange={(e) => setBulkQty(e.target.value)}
              className="w-16 h-8 text-xs"
            />
            <button
              type="button"
              onClick={applyBulkQty}
              className="h-8 px-2.5 rounded-lg bg-[#142B4A] text-white text-[11px] font-bold cursor-pointer hover:bg-[#1E3E69]"
            >
              Apply Qty
            </button>
          </div>
        </div>
      )}

      {/* Checklist Table */}
      <div className="rounded-xl border border-slate-200 overflow-x-auto max-h-[380px] overflow-y-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F3F5F8] text-[#142B4A] sticky top-0 z-10">
            <tr>
              <th className="px-3 py-2 w-10">Pick</th>
              <th className="px-3 py-2">Product</th>
              <th className="px-3 py-2">Regular / Member</th>
              <th className="px-3 py-2">Stock</th>
              <th className="px-3 py-2 w-28">Flash Price ₹</th>
              <th className="px-3 py-2 w-28">Member Flash ₹</th>
              <th className="px-3 py-2 w-20">Qty Cap</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-[#5C6777]">
                  No matching products found.
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const draft = selected[p.id];
                const isChecked = Boolean(draft);
                const avail = getAvailableStock(p);
                return (
                  <tr
                    key={p.id}
                    className={isChecked ? "bg-[#D6AD62]/10" : "hover:bg-[#F3F5F8]/50"}
                  >
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleProduct(p)}
                        className="h-4 w-4 accent-[#142B4A] cursor-pointer"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <div
                        className="flex items-center gap-2.5 cursor-pointer"
                        onClick={() => toggleProduct(p)}
                      >
                        <img
                          src={p.images[0]?.url || "/images/handbag-tan.jpg"}
                          alt=""
                          className="h-9 w-9 rounded-lg object-cover bg-[#F3F5F8] shrink-0"
                        />
                        <div>
                          <p className="font-bold text-[#142B4A] line-clamp-1">{p.name}</p>
                          <p className="text-[10px] font-mono text-[#5C6777]">{p.productCode}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className="font-semibold text-[#142B4A]">{formatINR(p.regularPrice)}</span>
                      <span className="text-[#8B6722] ml-1">({formatINR(p.memberPrice)})</span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <Badge variant={avail === 0 ? "danger" : avail <= 5 ? "warning" : "success"}>
                        {avail}
                      </Badge>
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        type="number"
                        min="1"
                        step="0.01"
                        disabled={!isChecked}
                        value={draft?.flashPrice ?? ""}
                        onChange={(e) => updateRow(p.id, { flashPrice: e.target.value })}
                        placeholder="Price"
                        className="h-8 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        type="number"
                        min="1"
                        step="0.01"
                        disabled={!isChecked}
                        value={draft?.memberFlashPrice ?? ""}
                        onChange={(e) => updateRow(p.id, { memberFlashPrice: e.target.value })}
                        placeholder="Optional"
                        className="h-8 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        type="number"
                        min="1"
                        disabled={!isChecked}
                        value={draft?.maxQuantity ?? ""}
                        onChange={(e) => updateRow(p.id, { maxQuantity: e.target.value })}
                        placeholder="Qty"
                        className="h-8 text-xs"
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminFlashSalesPage() {
  const { notify } = useAppContext();
  const [sales, setSales] = useState<FlashSale[]>([]);
  const [products, setProducts] = useState<AdminProductOption[]>([]);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState(() => ({
    name: "",
    startAt: toLocalDatetimeInput(new Date()),
    endAt: toLocalDatetimeInput(new Date(Date.now() + 24 * 3600_000)),
    status: "ACTIVE",
  }));
  const [selectedForNew, setSelectedForNew] = useState<Record<string, SelectedDraft>>({});

  // Bulk Add / Edit modal for existing campaigns
  const [editingSale, setEditingSale] = useState<FlashSale | null>(null);
  const [selectedForEdit, setSelectedForEdit] = useState<Record<string, SelectedDraft>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  const load = useCallback(async () => {
    const [fsRes, pRes] = await Promise.all([
      fetch("/api/v1/admin/flash-sales"),
      fetch("/api/v1/admin/products?limit=200"),
    ]);
    if (fsRes.ok) {
      const j = await fsRes.json();
      setSales(j.data?.flashSales ?? []);
    }
    if (pRes.ok) {
      const pj = await pRes.json();
      setProducts(pj.data?.products ?? []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toItemsPayload = (map: Record<string, SelectedDraft>) =>
    Object.entries(map).map(([productId, d]) => ({
      productId,
      flashPrice: Number(d.flashPrice),
      memberFlashPrice: d.memberFlashPrice ? Number(d.memberFlashPrice) : null,
      maxQuantity: Number(d.maxQuantity),
      isActive: true,
    }));

  const validateSelection = (map: Record<string, SelectedDraft>): string | null => {
    const entries = Object.entries(map);
    if (entries.length === 0) return "Select at least one product for the flash sale.";
    for (const [, d] of entries) {
      if (!Number(d.flashPrice) || Number(d.flashPrice) <= 0) {
        return "Every selected product must have a valid Flash Price above ₹0.";
      }
      if (!Number(d.maxQuantity) || Number(d.maxQuantity) < 1) {
        return "Every selected product must have a Quantity Cap of at least 1.";
      }
    }
    return null;
  };

  const createSale = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateSelection(selectedForNew);
    if (err) {
      notify(err, "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/v1/admin/flash-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          startAt: new Date(form.startAt).toISOString(),
          endAt: new Date(form.endAt).toISOString(),
          status: form.status,
          items: toItemsPayload(selectedForNew),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Failed to create flash sale", "error");
        return;
      }
      notify(
        `Created "${form.name}" with ${Object.keys(selectedForNew).length} product(s)!`,
        "success"
      );
      setForm((f) => ({ ...f, name: "" }));
      setSelectedForNew({});
      load();
    } finally {
      setSaving(false);
    }
  };

  const openBulkEditModal = (sale: FlashSale) => {
    setEditingSale(sale);
    const map: Record<string, SelectedDraft> = {};
    for (const item of sale.items) {
      if (!item.isActive) continue;
      map[item.productId] = {
        flashPrice: String(Number(item.flashPrice)),
        memberFlashPrice:
          item.memberFlashPrice !== null && item.memberFlashPrice !== undefined
            ? String(Number(item.memberFlashPrice))
            : "",
        maxQuantity: String(item.maxQuantity),
      };
    }
    setSelectedForEdit(map);
  };

  const saveBulkEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSale) return;
    const err = validateSelection(selectedForEdit);
    if (err) {
      notify(err, "error");
      return;
    }
    setSavingEdit(true);
    try {
      const removeItemIds = editingSale.items
        .filter((item) => item.isActive && !selectedForEdit[item.productId])
        .map((item) => item.id);

      const res = await fetch(`/api/v1/admin/flash-sales/${editingSale.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: toItemsPayload(selectedForEdit),
          ...(removeItemIds.length > 0 ? { removeItemIds } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Could not update flash sale products", "error");
        return;
      }
      notify(
        `Saved ${Object.keys(selectedForEdit).length} product(s) to "${editingSale.name}"!`,
        "success"
      );
      setEditingSale(null);
      load();
    } finally {
      setSavingEdit(false);
    }
  };

  const removeCampaignItem = async (saleId: string, itemId: string) => {
    if (!confirm("Remove this product from the flash sale?")) return;
    const res = await fetch(`/api/v1/admin/flash-sales/${saleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ removeItemIds: [itemId] }),
    });
    if (res.ok) {
      notify("Product removed from flash sale", "info");
      load();
    }
  };

  const toggleStatus = async (id: string, status: string) => {
    const res = await fetch(`/api/v1/admin/flash-sales/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      notify(`Campaign marked ${status}`, "success");
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#142B4A] flex items-center gap-2">
          <Zap className="h-5 w-5 text-[#D6AD62]" /> Flash Sales &amp; Daily Drops
        </h2>
        <p className="text-xs text-[#5C6777]">
          Select multiple catalogue products at once, set individual or % flash prices, and launch timed campaigns without duplicating stock.
        </p>
      </div>

      {/* Create Campaign with Bulk Product Selection */}
      <form onSubmit={createSale} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="grid sm:grid-cols-4 gap-3 items-end">
          <div className="sm:col-span-2">
            <Label>Campaign Name</Label>
            <Input
              required
              placeholder="Today's Flash Drops / Weekend Sale"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <Label>Start (Local Time)</Label>
            <Input
              required
              type="datetime-local"
              value={form.startAt}
              onChange={(e) => setForm({ ...form, startAt: e.target.value })}
            />
          </div>
          <div>
            <Label>End (Local Time)</Label>
            <Input
              required
              type="datetime-local"
              value={form.endAt}
              onChange={(e) => setForm({ ...form, endAt: e.target.value })}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <h3 className="text-sm font-bold text-[#142B4A]">
            Select Products &amp; Set Flash Prices
          </h3>
          <div className="w-40">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="ACTIVE">ACTIVE</option>
              <option value="SCHEDULED">SCHEDULED</option>
              <option value="DRAFT">DRAFT</option>
            </Select>
          </div>
        </div>

        <BulkProductPicker
          products={products}
          selected={selectedForNew}
          onChange={setSelectedForNew}
        />

        <button
          type="submit"
          disabled={saving || Object.keys(selectedForNew).length === 0}
          className="w-full h-11 rounded-xl bg-[#142B4A] text-white text-xs font-bold hover:bg-[#1E3E69] disabled:opacity-50 cursor-pointer"
        >
          {saving
            ? "Launching Campaign…"
            : `Launch Flash Sale with ${Object.keys(selectedForNew).length} Selected Product(s)`}
        </button>
      </form>

      {/* Existing Campaigns */}
      <div className="space-y-4">
        {sales.map((s) => (
          <div key={s.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-base text-[#142B4A]">{s.name}</h3>
                  <Badge variant={s.status === "ACTIVE" ? "success" : s.status === "EXPIRED" ? "muted" : "warning"}>
                    {s.status}
                  </Badge>
                </div>
                <p className="text-[11px] text-[#5C6777] mt-0.5">
                  {formatISTDateTime(s.startAt)} → {formatISTDateTime(s.endAt)} • {s.items.filter((i) => i.isActive).length} active product(s)
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openBulkEditModal(s)}
                  className="h-8 px-3 rounded-lg bg-[#D6AD62] text-[#142B4A] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#E8CA8C]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add / Edit Products
                </button>
                {s.status !== "ACTIVE" && (
                  <button type="button" onClick={() => toggleStatus(s.id, "ACTIVE")} className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer">
                    Activate
                  </button>
                )}
                {s.status === "ACTIVE" && (
                  <button type="button" onClick={() => toggleStatus(s.id, "DISABLED")} className="h-8 px-3 rounded-lg bg-slate-200 text-[#142B4A] text-[11px] font-bold cursor-pointer">
                    Disable
                  </button>
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {s.items.filter((i) => i.isActive).map((item) => (
                <div key={item.id} className="rounded-xl bg-[#F3F5F8] p-3 text-xs space-y-1 relative">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-[#142B4A] line-clamp-1">{item.product.name}</p>
                    <button
                      type="button"
                      onClick={() => removeCampaignItem(s.id, item.id)}
                      className="text-red-500 hover:bg-red-50 rounded p-0.5 cursor-pointer shrink-0"
                      title="Remove from campaign"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="font-mono text-[10px] text-[#5C6777]">{item.product.productCode}</p>
                  <p>
                    <strong className="text-rose-600">{formatINR(item.flashPrice)}</strong>{" "}
                    <span className="text-slate-400 line-through">{formatINR(item.product.regularPrice)}</span>
                    {item.memberFlashPrice ? (
                      <span className="text-[#8B6722] ml-1 text-[10px]">
                        (Mem: {formatINR(item.memberFlashPrice)})
                      </span>
                    ) : null}
                  </p>
                  <p className="text-[11px] text-[#5C6777]">
                    Sold: {item.soldQuantity} • Reserved: {item.reservedQuantity} / {item.maxQuantity}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Bulk Add / Update Products Modal */}
      {editingSale && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <form
            onSubmit={saveBulkEdit}
            className="bg-white rounded-3xl max-w-5xl w-full p-6 space-y-4 my-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#142B4A]">
                  Bulk Add / Edit Products — {editingSale.name}
                </h3>
                <p className="text-xs text-[#5C6777]">
                  Tick products to include, adjust individual Flash Prices / Qty Caps, or use Bulk Apply %.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSale(null)}
                className="text-2xl font-bold text-slate-400 cursor-pointer"
              >
                ×
              </button>
            </div>

            <BulkProductPicker
              products={products}
              selected={selectedForEdit}
              onChange={setSelectedForEdit}
            />

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingSale(null)}
                className="h-10 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit || Object.keys(selectedForEdit).length === 0}
                className="h-10 px-6 rounded-xl bg-[#142B4A] text-white text-xs font-bold hover:bg-[#1E3E69] disabled:opacity-50 cursor-pointer"
              >
                {savingEdit
                  ? "Saving…"
                  : `Save ${Object.keys(selectedForEdit).length} Product(s) to Campaign`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { formatISTDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";

interface InvRow {
  id: string;
  productId: string;
  quantityOnHand: number;
  quantityReserved: number;
  availableStock: number;
  reorderLevel: number;
  isLowStock: boolean;
  isOutOfStock: boolean;
  product: { name: string; productCode: string; sku: string };
}

interface MovementRow {
  id: string;
  movementType: string;
  quantityDelta: number;
  balanceAfter: number;
  reason: string | null;
  createdAt: string;
  product: { name: string; productCode: string };
}

export default function AdminInventoryPage() {
  const { notify } = useAppContext();
  const [rows, setRows] = useState<InvRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [adjust, setAdjust] = useState({
    productId: "",
    movementType: "PURCHASE_IN",
    quantity: "10",
    reason: "",
  });

  const load = useCallback(async () => {
    const [iRes, mRes] = await Promise.all([
      fetch("/api/v1/admin/inventory"),
      fetch("/api/v1/admin/inventory/movements?limit=30"),
    ]);
    if (iRes.ok) {
      const ij = await iRes.json();
      const list: InvRow[] = ij.data?.inventory ?? [];
      setRows(list);
      setAdjust((a) => (a.productId ? a : { ...a, productId: list[0]?.productId || "" }));
    }
    if (mRes.ok) {
      const mj = await mRes.json();
      setMovements(mj.data?.movements ?? []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: adjust.productId,
        movementType: adjust.movementType,
        quantity: Number(adjust.quantity),
        reason: adjust.reason,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Adjustment failed", "error");
      return;
    }
    notify("Stock adjusted & recorded in movement ledger!", "success");
    setAdjust((a) => ({ ...a, reason: "" }));
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#142B4A]">
          Inventory &amp; Stock Movements
        </h2>
        <p className="text-xs text-[#5C6777]">
          Formula: <strong>Available Stock = On Hand − Reserved</strong> • Every change logs an immutable ledger entry.
        </p>
      </div>

      {/* Adjustment Form */}
      <form
        onSubmit={submitAdjustment}
        className="rounded-2xl bg-white border border-slate-200 p-5 grid sm:grid-cols-5 gap-3 items-end"
      >
        <div className="sm:col-span-2">
          <Label>Product</Label>
          <Select value={adjust.productId} onChange={(e) => setAdjust({ ...adjust, productId: e.target.value })}>
            {rows.map((r) => (
              <option key={r.id} value={r.productId}>
                {r.product.productCode} — {r.product.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Movement Type</Label>
          <Select value={adjust.movementType} onChange={(e) => setAdjust({ ...adjust, movementType: e.target.value })}>
            <option value="PURCHASE_IN">Purchase In (+)</option>
            <option value="ADJUSTMENT_IN">Adjustment In (+)</option>
            <option value="RETURN_RESTORE">Return Restore (+)</option>
            <option value="ADJUSTMENT_OUT">Adjustment Out (−)</option>
            <option value="DAMAGE_OUT">Damage Out (−)</option>
          </Select>
        </div>
        <div>
          <Label>Quantity</Label>
          <Input required type="number" min="1" value={adjust.quantity} onChange={(e) => setAdjust({ ...adjust, quantity: e.target.value })} />
        </div>
        <div>
          <Label>Reason</Label>
          <Input required placeholder="New batch received" value={adjust.reason} onChange={(e) => setAdjust({ ...adjust, reason: e.target.value })} />
        </div>
        <button
          type="submit"
          className="sm:col-span-5 h-10 rounded-xl bg-[#142B4A] text-white text-xs font-bold hover:bg-[#1E3E69] cursor-pointer"
        >
          Apply Stock Adjustment
        </button>
      </form>

      {/* Stock Table */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3 font-bold">Product</th>
              <th className="px-4 py-3 font-bold">On Hand</th>
              <th className="px-4 py-3 font-bold">Reserved</th>
              <th className="px-4 py-3 font-bold">Available</th>
              <th className="px-4 py-3 font-bold">Reorder Level</th>
              <th className="px-4 py-3 font-bold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">
                  <p className="font-bold text-[#142B4A]">{r.product.name}</p>
                  <p className="font-mono text-[10px] text-[#5C6777]">{r.product.productCode}</p>
                </td>
                <td className="px-4 py-3 font-semibold">{r.quantityOnHand}</td>
                <td className="px-4 py-3 text-amber-700 font-semibold">{r.quantityReserved}</td>
                <td className="px-4 py-3 font-extrabold text-[#142B4A]">{r.availableStock}</td>
                <td className="px-4 py-3">{r.reorderLevel}</td>
                <td className="px-4 py-3">
                  {r.isOutOfStock ? (
                    <Badge variant="danger">Sold Out</Badge>
                  ) : r.isLowStock ? (
                    <Badge variant="warning">Low Stock</Badge>
                  ) : (
                    <Badge variant="success">Healthy</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Movement History */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-100 font-bold text-sm text-[#142B4A]">
          Recent Stock Movement Ledger
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase">
            <tr>
              <th className="px-4 py-2.5">Date (IST)</th>
              <th className="px-4 py-2.5">Product</th>
              <th className="px-4 py-2.5">Type</th>
              <th className="px-4 py-2.5">Delta</th>
              <th className="px-4 py-2.5">Balance After</th>
              <th className="px-4 py-2.5">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {movements.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-2.5 whitespace-nowrap">{formatISTDateTime(m.createdAt)}</td>
                <td className="px-4 py-2.5 font-semibold">{m.product.productCode}</td>
                <td className="px-4 py-2.5"><Badge variant="muted">{m.movementType}</Badge></td>
                <td className={`px-4 py-2.5 font-bold ${m.quantityDelta > 0 ? "text-emerald-700" : m.quantityDelta < 0 ? "text-red-600" : "text-[#5C6777]"}`}>
                  {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                </td>
                <td className="px-4 py-2.5 font-bold">{m.balanceAfter}</td>
                <td className="px-4 py-2.5 text-[#5C6777]">{m.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Zap } from "lucide-react";
import { formatINR, formatISTDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";

interface FlashSale {
  id: string;
  name: string;
  status: string;
  startAt: string;
  endAt: string;
  items: {
    id: string;
    flashPrice: string | number;
    maxQuantity: number;
    reservedQuantity: number;
    soldQuantity: number;
    product: { name: string; productCode: string; regularPrice: string | number };
  }[];
}

export default function AdminFlashSalesPage() {
  const { notify } = useAppContext();
  const [sales, setSales] = useState<FlashSale[]>([]);
  const [products, setProducts] = useState<{ id: string; name: string; productCode: string }[]>([]);
  const [form, setForm] = useState({
    name: "",
    startAt: new Date().toISOString().slice(0, 16),
    endAt: new Date(Date.now() + 24 * 3600_000).toISOString().slice(0, 16),
    status: "ACTIVE",
    productId: "",
    flashPrice: "499",
    maxQuantity: "10",
  });

  const load = useCallback(async () => {
    const [fsRes, pRes] = await Promise.all([
      fetch("/api/v1/admin/flash-sales"),
      fetch("/api/v1/admin/products?limit=100"),
    ]);
    if (fsRes.ok) {
      const j = await fsRes.json();
      setSales(j.data?.flashSales ?? []);
    }
    if (pRes.ok) {
      const pj = await pRes.json();
      const list = pj.data?.products ?? [];
      setProducts(list);
      setForm((f) => (f.productId ? f : { ...f, productId: list[0]?.id || "" }));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const createSale = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/flash-sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        startAt: new Date(form.startAt).toISOString(),
        endAt: new Date(form.endAt).toISOString(),
        status: form.status,
        items: form.productId
          ? [
              {
                productId: form.productId,
                flashPrice: Number(form.flashPrice),
                maxQuantity: Number(form.maxQuantity),
                isActive: true,
              },
            ]
          : [],
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Failed to create flash sale", "error");
      return;
    }
    notify("Flash sale campaign created (linked to existing catalogue SKU)!", "success");
    setForm((f) => ({ ...f, name: "" }));
    load();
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
          Link existing catalogue products to timed campaigns without duplicating SKUs or inventory.
        </p>
      </div>

      <form onSubmit={createSale} className="rounded-2xl bg-white border border-slate-200 p-5 grid sm:grid-cols-3 gap-3 items-end">
        <div>
          <Label>Campaign Name</Label>
          <Input required placeholder="Weekend Handbags Drop" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <Label>Start (Local Time)</Label>
          <Input required type="datetime-local" value={form.startAt} onChange={(e) => setForm({ ...form, startAt: e.target.value })} />
        </div>
        <div>
          <Label>End (Local Time)</Label>
          <Input required type="datetime-local" value={form.endAt} onChange={(e) => setForm({ ...form, endAt: e.target.value })} />
        </div>
        <div>
          <Label>Link Existing Product</Label>
          <Select value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.productCode} — {p.name}</option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Flash Price (₹)</Label>
          <Input required type="number" min="1" value={form.flashPrice} onChange={(e) => setForm({ ...form, flashPrice: e.target.value })} />
        </div>
        <div>
          <Label>Quantity Cap</Label>
          <Input required type="number" min="1" value={form.maxQuantity} onChange={(e) => setForm({ ...form, maxQuantity: e.target.value })} />
        </div>
        <button type="submit" className="sm:col-span-3 h-10 rounded-xl bg-[#142B4A] text-white text-xs font-bold hover:bg-[#1E3E69] cursor-pointer">
          Launch Flash Sale Campaign
        </button>
      </form>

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
                  {formatISTDateTime(s.startAt)} → {formatISTDateTime(s.endAt)}
                </p>
              </div>
              <div className="flex gap-2">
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
              {s.items.map((item) => (
                <div key={item.id} className="rounded-xl bg-[#F3F5F8] p-3 text-xs space-y-1">
                  <p className="font-bold text-[#142B4A] line-clamp-1">{item.product.name}</p>
                  <p className="font-mono text-[10px] text-[#5C6777]">{item.product.productCode}</p>
                  <p>
                    <strong className="text-rose-600">{formatINR(item.flashPrice)}</strong>{" "}
                    <span className="text-slate-400 line-through">{formatINR(item.product.regularPrice)}</span>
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
    </div>
  );
}

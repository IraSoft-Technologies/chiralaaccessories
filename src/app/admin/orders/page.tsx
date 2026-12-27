"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Truck } from "lucide-react";
import { formatINR, formatISTDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";

interface AdminOrder {
  id: string;
  orderNumber: string;
  source: string;
  orderStatus: string;
  paymentMethod: string;
  paymentStatus: string;
  deliveryType: string;
  grandTotal: string | number;
  createdAt: string;
  customer: { fullName: string; mobileNumber: string | null; email?: string | null };
  shipment?: { awbNumber?: string | null; courierName?: string | null } | null;
}

export default function AdminOrdersPage() {
  const { notify } = useAppContext();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [sourceFilter, setSourceFilter] = useState("ALL");

  const load = useCallback(async () => {
    const res = await fetch(`/api/v1/admin/orders?limit=100&source=${sourceFilter}`);
    if (res.ok) {
      const json = await res.json();
      setOrders(json.data?.orders ?? []);
    }
  }, [sourceFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (orderId: string, orderStatus: string) => {
    const res = await fetch(`/api/v1/admin/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderStatus, note: `Admin updated status to ${orderStatus}` }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Status transition rejected", "error");
      return;
    }
    notify(`Order updated to ${orderStatus}`, "success");
    load();
  };

  const createShipment = async (orderId: string) => {
    const res = await fetch(`/api/v1/admin/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ createShipment: true }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Shipment creation failed", "error");
      return;
    }
    notify(`Shipment AWB ${json.data.shipment.awbNumber} created!`, "success");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#142B4A]">
            Unified Order Management
          </h2>
          <p className="text-xs text-[#5C6777]">
            Website, WhatsApp &amp; Admin orders managed from one central queue.
          </p>
        </div>
        <div className="w-48">
          <Select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
            <option value="ALL">All Sources</option>
            <option value="WEBSITE">WEBSITE</option>
            <option value="WHATSAPP">WHATSAPP</option>
            <option value="ADMIN">ADMIN</option>
          </Select>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3 font-bold">Order #</th>
              <th className="px-4 py-3 font-bold">Source</th>
              <th className="px-4 py-3 font-bold">Customer</th>
              <th className="px-4 py-3 font-bold">Payment</th>
              <th className="px-4 py-3 font-bold">Total</th>
              <th className="px-4 py-3 font-bold">Status</th>
              <th className="px-4 py-3 font-bold">Fulfilment</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-[#5C6777]">
                  No orders yet.
                </td>
              </tr>
            ) : (
              orders.map((o) => (
                <tr key={o.id} className="hover:bg-[#F3F5F8]/40">
                  <td className="px-4 py-3">
                    <p className="font-mono font-bold text-[#142B4A]">{o.orderNumber}</p>
                    <p className="text-[10px] text-[#5C6777]">{formatISTDateTime(o.createdAt)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={o.source === "WHATSAPP" ? "success" : "navy"}>
                      {o.source}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{o.customer.fullName}</p>
                    <p className="text-[10px] text-[#5C6777]">{o.customer.mobileNumber || o.customer.email || "—"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{o.paymentMethod}</p>
                    <Badge variant={o.paymentStatus === "PAID" ? "success" : "warning"}>
                      {o.paymentStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-extrabold text-[#142B4A]">
                    {formatINR(o.grandTotal)}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={o.orderStatus}
                      onChange={(e) => updateStatus(o.id, e.target.value)}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold bg-white"
                    >
                      {["PENDING", "CONFIRMED", "PROCESSING", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    {o.shipment?.awbNumber ? (
                      <span className="text-[11px] font-mono text-emerald-700">
                        AWB: {o.shipment.awbNumber}
                      </span>
                    ) : o.deliveryType === "COURIER" ? (
                      <button
                        type="button"
                        onClick={() => createShipment(o.id)}
                        className="h-7 px-2.5 rounded-lg bg-[#D6AD62] text-[#142B4A] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Truck className="h-3 w-3" /> Ship
                      </button>
                    ) : (
                      <Badge variant="muted">Local Chirala</Badge>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

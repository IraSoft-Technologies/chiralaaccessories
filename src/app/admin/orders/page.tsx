"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Truck, Share2, Copy, ExternalLink, Upload, FileImage, Eye } from "lucide-react";
import { formatINR, formatISTDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";

interface AdminOrderItem {
  id: string;
  productNameSnapshot: string;
  productCodeSnapshot: string;
  skuSnapshot: string;
  variantLabelSnapshot?: string | null;
  quantity: number;
  unitPrice: string | number;
  lineTotal: string | number;
}

interface AdminOrderAddress {
  recipientName: string;
  mobileNumber: string;
  line1: string;
  line2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  pincode: string;
  country?: string;
}

interface AdminOrder {
  id: string;
  orderNumber: string;
  source: string;
  orderStatus: string;
  paymentMethod: string;
  paymentStatus: string;
  deliveryType: string;
  grandTotal: string | number;
  customerNotes?: string | null;
  adminNotes?: string | null;
  createdAt: string;
  customer: { fullName: string; mobileNumber: string | null; email?: string | null };
  address?: AdminOrderAddress | null;
  items: AdminOrderItem[];
  payments?: { manualReferenceUtr?: string | null }[];
  shipment?: {
    courierName?: string | null;
    awbNumber?: string | null;
    trackingUrl?: string | null;
    lrPhotoUrl?: string | null;
    shippingCost?: string | number | null;
  } | null;
}

const COURIER_PRESETS = [
  "DTDC",
  "Professional Courier",
  "BlueDart",
  "Delhivery",
  "APSRTC Cargo",
  "Navata Transport",
  "India Post",
];

function buildVendorShareText(o: AdminOrder): string {
  const itemLines = (o.items ?? []).map(
    (i) =>
      `- ${i.productNameSnapshot}${i.variantLabelSnapshot ? ` (${i.variantLabelSnapshot})` : ""} [${i.productCodeSnapshot}] x ${i.quantity}`
  );
  const a = o.address;
  return [
    `Order Dispatch Request – Chirala Accessories`,
    `Order #: ${o.orderNumber}`,
    `Delivery Mode: ${o.deliveryType}`,
    "",
    `Items to Dispatch:`,
    ...(itemLines.length ? itemLines : ["- (see admin panel)"]),
    "",
    `Customer / Delivery Details:`,
    `Name: ${a?.recipientName || o.customer.fullName}`,
    `Phone: ${a?.mobileNumber || o.customer.mobileNumber || "N/A"}`,
    ...(o.customer.email ? [`Email: ${o.customer.email}`] : []),
    ...(a
      ? [
          `Address: ${a.line1}${a.line2 ? `, ${a.line2}` : ""}`,
          ...(a.landmark ? [`Landmark: ${a.landmark}`] : []),
          `City/State: ${a.city}, ${a.state}`,
          `Pincode: ${a.pincode}`,
        ]
      : ["Address: Not available"]),
    ...(o.customerNotes ? ["", `Customer Note: ${o.customerNotes}`] : []),
  ].join("\n");
}

export default function AdminOrdersPage() {
  const { notify } = useAppContext();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [courierList, setCourierList] = useState<
    { id: string; name: string; trackingUrlTemplate: string | null }[]
  >([]);
  const [sourceFilter, setSourceFilter] = useState("ALL");

  // Vendor Share / Details Modal
  const [detailOrder, setDetailOrder] = useState<AdminOrder | null>(null);

  // Flexible Courier Dispatch Modal
  const [shipOrder, setShipOrder] = useState<AdminOrder | null>(null);
  const [uploadingLr, setUploadingLr] = useState(false);
  const [savingShip, setSavingShip] = useState(false);
  const [shipForm, setShipForm] = useState({
    courierCompanyId: "",
    courierName: "",
    awbNumber: "",
    trackingUrl: "",
    lrPhotoUrl: "",
    shippingCost: "",
    note: "",
    markShipped: true,
  });

  const load = useCallback(async () => {
    const [res, cRes] = await Promise.all([
      fetch(`/api/v1/admin/orders?limit=100&source=${sourceFilter}`),
      fetch("/api/v1/admin/couriers?activeOnly=true"),
    ]);
    if (res.ok) {
      const json = await res.json();
      setOrders(json.data?.orders ?? []);
    }
    if (cRes.ok) {
      const cj = await cRes.json();
      setCourierList(cj.data?.couriers ?? []);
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

  const openShipModal = (o: AdminOrder) => {
    setShipOrder(o);
    setShipForm({
      courierCompanyId: "",
      courierName: o.shipment?.courierName || "",
      awbNumber: o.shipment?.awbNumber || "",
      trackingUrl: o.shipment?.trackingUrl || "",
      lrPhotoUrl: o.shipment?.lrPhotoUrl || "",
      shippingCost: o.shipment?.shippingCost !== null && o.shipment?.shippingCost !== undefined ? String(Number(o.shipment.shippingCost)) : "",
      note: "",
      markShipped: true,
    });
  };

  const handleLrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLr(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/v1/admin/uploads", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "LR photo upload failed", "error");
        return;
      }
      setShipForm((f) => ({ ...f, lrPhotoUrl: json.data.url }));
      notify("LR photo uploaded!", "success");
    } finally {
      setUploadingLr(false);
      e.target.value = "";
    }
  };

  const saveManualShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shipOrder) return;
    setSavingShip(true);
    try {
      const res = await fetch(`/api/v1/admin/orders/${shipOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          manualShipment: {
            courierCompanyId: shipForm.courierCompanyId || null,
            courierName: shipForm.courierName,
            awbNumber: shipForm.awbNumber,
            trackingUrl: shipForm.trackingUrl.trim() || null,
            lrPhotoUrl: shipForm.lrPhotoUrl.trim() || null,
            shippingCost: shipForm.shippingCost ? Number(shipForm.shippingCost) : undefined,
            note: shipForm.note.trim() || null,
            markShipped: shipForm.markShipped,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Could not save tracking details", "error");
        return;
      }
      notify(`Tracking saved (${shipForm.courierName}: ${shipForm.awbNumber})!`, "success");
      setShipOrder(null);
      load();
    } finally {
      setSavingShip(false);
    }
  };

  const copyVendorText = async (o: AdminOrder) => {
    const text = buildVendorShareText(o);
    await navigator.clipboard.writeText(text);
    notify("Order & customer details copied for vendor!", "success");
  };

  const shareVendorWhatsApp = (o: AdminOrder) => {
    const text = buildVendorShareText(o);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#142B4A]">
            Unified Order Management
          </h2>
          <p className="text-xs text-[#5C6777]">
            Share customer details with any vendor and add any courier&apos;s Tracking ID, link &amp; LR photo.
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
              <th className="px-4 py-3 font-bold">Customer &amp; Vendor Share</th>
              <th className="px-4 py-3 font-bold">Payment</th>
              <th className="px-4 py-3 font-bold">Total</th>
              <th className="px-4 py-3 font-bold">Status</th>
              <th className="px-4 py-3 font-bold">Courier / Tracking / LR</th>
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
                <tr key={o.id} className="hover:bg-[#F3F5F8]/40 align-top">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="font-mono font-bold text-[#142B4A]">{o.orderNumber}</p>
                    <p className="text-[10px] text-[#5C6777]">{formatISTDateTime(o.createdAt)}</p>
                    <p className="text-[10px] text-[#5C6777] mt-0.5">{o.items?.length || 0} item(s)</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={o.source === "WHATSAPP" ? "success" : "navy"}>
                      {o.source}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 space-y-1">
                    <p className="font-semibold text-[#142B4A]">{o.address?.recipientName || o.customer.fullName}</p>
                    <p className="text-[10px] text-[#5C6777]">
                      {o.address?.mobileNumber || o.customer.mobileNumber || o.customer.email || "—"}
                      {o.address?.pincode ? ` • ${o.address.city} (${o.address.pincode})` : ""}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setDetailOrder(o)}
                        className="px-2 py-0.5 rounded-md bg-[#F3F5F8] text-[#142B4A] font-semibold text-[10px] inline-flex items-center gap-1 hover:bg-slate-200 cursor-pointer"
                      >
                        <Eye className="h-3 w-3" /> Details
                      </button>
                      <button
                        type="button"
                        onClick={() => shareVendorWhatsApp(o)}
                        className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold text-[10px] inline-flex items-center gap-1 hover:bg-emerald-100 cursor-pointer"
                      >
                        <Share2 className="h-3 w-3" /> Vendor WA
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="font-semibold">{o.paymentMethod}</p>
                    <Badge variant={o.paymentStatus === "PAID" ? "success" : "warning"}>
                      {o.paymentStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-extrabold text-[#142B4A] whitespace-nowrap">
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
                  <td className="px-4 py-3 space-y-1.5 min-w-[170px]">
                    {o.shipment?.awbNumber ? (
                      <div className="space-y-0.5">
                        <p className="font-bold text-[#142B4A]">{o.shipment.courierName || "Courier"}</p>
                        <p className="text-[10px] font-mono text-emerald-700">ID/LR: {o.shipment.awbNumber}</p>
                        <div className="flex flex-wrap gap-2 text-[10px] font-bold">
                          {o.shipment.trackingUrl && (
                            <a
                              href={o.shipment.trackingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-700 hover:underline inline-flex items-center gap-0.5"
                            >
                              Track <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          )}
                          {o.shipment.lrPhotoUrl && (
                            <a
                              href={o.shipment.lrPhotoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#8B6722] hover:underline inline-flex items-center gap-0.5"
                            >
                              <FileImage className="h-2.5 w-2.5" /> LR Photo
                            </a>
                          )}
                        </div>
                      </div>
                    ) : (
                      <span className="text-[10px] text-[#5C6777]">
                        {o.deliveryType === "LOCAL" ? "Local Chirala" : "Not dispatched"}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openShipModal(o)}
                      className="h-7 px-2.5 rounded-lg bg-[#D6AD62] text-[#142B4A] font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer hover:bg-[#E8CA8C]"
                    >
                      <Truck className="h-3 w-3" />
                      {o.shipment?.awbNumber ? "Edit Tracking" : "Add Courier / LR"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Order Details & Vendor Share Modal */}
      {detailOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-4 my-8 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#142B4A]">
                  {detailOrder.orderNumber}
                </h3>
                <p className="text-xs text-[#5C6777]">
                  {formatISTDateTime(detailOrder.createdAt)} • {detailOrder.source} • {detailOrder.deliveryType}
                </p>
              </div>
              <button type="button" onClick={() => setDetailOrder(null)} className="text-2xl font-bold text-slate-400 cursor-pointer">×</button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl bg-[#F3F5F8] p-4 space-y-1">
                <p className="font-bold text-[#142B4A] uppercase tracking-wider text-[10px]">Customer &amp; Delivery Address</p>
                <p className="font-bold text-sm text-[#142B4A]">{detailOrder.address?.recipientName || detailOrder.customer.fullName}</p>
                <p>Phone: <strong>{detailOrder.address?.mobileNumber || detailOrder.customer.mobileNumber || "—"}</strong></p>
                {detailOrder.customer.email && <p>Email: {detailOrder.customer.email}</p>}
                {detailOrder.address && (
                  <>
                    <p>{detailOrder.address.line1}{detailOrder.address.line2 ? `, ${detailOrder.address.line2}` : ""}</p>
                    {detailOrder.address.landmark && <p>Landmark: {detailOrder.address.landmark}</p>}
                    <p>{detailOrder.address.city}, {detailOrder.address.state} – <strong>{detailOrder.address.pincode}</strong></p>
                  </>
                )}
              </div>

              <div className="rounded-xl bg-[#F3F5F8] p-4 space-y-1">
                <p className="font-bold text-[#142B4A] uppercase tracking-wider text-[10px]">Payment &amp; Notes</p>
                <p>Method: <strong>{detailOrder.paymentMethod}</strong></p>
                <p>Status: <strong>{detailOrder.paymentStatus}</strong></p>
                <p>Total: <strong className="text-[#142B4A]">{formatINR(detailOrder.grandTotal)}</strong></p>
                {detailOrder.payments?.[0]?.manualReferenceUtr && (
                  <p>UTR: <span className="font-mono">{detailOrder.payments[0].manualReferenceUtr}</span></p>
                )}
                {detailOrder.customerNotes && <p className="pt-1 text-[#5C6777]">Note: {detailOrder.customerNotes}</p>}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-[#F3F5F8] text-[#142B4A]">
                  <tr>
                    <th className="px-3 py-2 text-left">Item</th>
                    <th className="px-3 py-2 text-left">Code / Colour</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detailOrder.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2 font-semibold text-[#142B4A]">{item.productNameSnapshot}</td>
                      <td className="px-3 py-2 text-[#5C6777]">
                        <span className="font-mono">{item.productCodeSnapshot}</span>
                        {item.variantLabelSnapshot ? ` • ${item.variantLabelSnapshot}` : ""}
                      </td>
                      <td className="px-3 py-2 text-right">{item.quantity}</td>
                      <td className="px-3 py-2 text-right font-bold">{formatINR(item.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => copyVendorText(detailOrder)}
                className="h-10 px-4 rounded-xl border border-[#142B4A] text-[#142B4A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#F3F5F8]"
              >
                <Copy className="h-3.5 w-3.5" /> Copy for Vendor
              </button>
              <button
                type="button"
                onClick={() => shareVendorWhatsApp(detailOrder)}
                className="h-10 px-5 rounded-xl bg-[#16A34A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#15803D]"
              >
                <Share2 className="h-3.5 w-3.5" /> Share to Vendor on WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Any-Courier Dispatch / Tracking / LR Photo Modal */}
      {shipOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <form
            onSubmit={saveManualShipment}
            className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 my-8 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#142B4A]">
                  Courier &amp; LR Details
                </h3>
                <p className="text-xs text-[#5C6777]">Order {shipOrder.orderNumber} — works with any courier or parcel office</p>
              </div>
              <button type="button" onClick={() => setShipOrder(null)} className="text-2xl font-bold text-slate-400 cursor-pointer">×</button>
            </div>

            <div className="space-y-3">
              {courierList.length > 0 && (
                <div>
                  <Label>Select Saved Courier Company (optional)</Label>
                  <Select
                    value={shipForm.courierCompanyId}
                    onChange={(e) => {
                      const id = e.target.value;
                      const picked = courierList.find((c) => c.id === id);
                      setShipForm((f) => ({
                        ...f,
                        courierCompanyId: id,
                        courierName: picked ? picked.name : f.courierName,
                        trackingUrl:
                          picked?.trackingUrlTemplate && f.awbNumber
                            ? picked.trackingUrlTemplate.replace(/\{trackingId\}|\{awb\}/g, encodeURIComponent(f.awbNumber))
                            : f.trackingUrl,
                      }));
                    }}
                  >
                    <option value="">Custom / Any parcel office...</option>
                    {courierList.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Select>
                </div>
              )}
              <div>
                <Label>Courier / Parcel Office Name</Label>
                <Input
                  required
                  placeholder="e.g. DTDC, APSRTC Cargo, Navata, Professional"
                  value={shipForm.courierName}
                  onChange={(e) => setShipForm({ ...shipForm, courierName: e.target.value })}
                />
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {COURIER_PRESETS.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setShipForm((f) => ({ ...f, courierName: name }))}
                      className="px-2 py-0.5 rounded-full bg-[#F3F5F8] text-[10px] font-semibold text-[#142B4A] hover:bg-[#D6AD62]/30 cursor-pointer"
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label>Tracking ID / AWB / LR Number</Label>
                <Input
                  required
                  placeholder="Enter courier tracking or LR number"
                  value={shipForm.awbNumber}
                  onChange={(e) => setShipForm({ ...shipForm, awbNumber: e.target.value })}
                />
              </div>

              <div>
                <Label>Tracking Link URL (optional)</Label>
                <Input
                  type="url"
                  placeholder="https://www.dtdc.in/tracking/..."
                  value={shipForm.trackingUrl}
                  onChange={(e) => setShipForm({ ...shipForm, trackingUrl: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label>LR / Parcel Receipt Photo (optional)</Label>
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Upload photo or paste URL"
                    value={shipForm.lrPhotoUrl}
                    onChange={(e) => setShipForm({ ...shipForm, lrPhotoUrl: e.target.value })}
                    className="flex-1"
                  />
                  <label className="h-10 px-4 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#1E3E69] shrink-0">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingLr ? "Uploading…" : "Upload LR"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleLrUpload} className="hidden" />
                  </label>
                </div>
                {shipForm.lrPhotoUrl && (
                  <a href={shipForm.lrPhotoUrl} target="_blank" rel="noopener noreferrer" className="inline-block">
                    <img
                      src={shipForm.lrPhotoUrl}
                      alt="LR Receipt Preview"
                      className="h-24 rounded-xl border border-slate-200 object-cover mt-1"
                    />
                  </a>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label>Courier Charge ₹ (optional)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={shipForm.shippingCost}
                    onChange={(e) => setShipForm({ ...shipForm, shippingCost: e.target.value })}
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#142B4A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shipForm.markShipped}
                      onChange={(e) => setShipForm({ ...shipForm, markShipped: e.target.checked })}
                      className="accent-[#142B4A]"
                    />
                    Mark order SHIPPED &amp; notify customer
                  </label>
                </div>
              </div>

              <div>
                <Label>Dispatch Note (optional)</Label>
                <Textarea
                  placeholder="e.g. Dispatched from Chirala parcel office, expected in 3 days"
                  value={shipForm.note}
                  onChange={(e) => setShipForm({ ...shipForm, note: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setShipOrder(null)} className="h-10 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingShip}
                className="h-10 px-6 rounded-xl bg-[#142B4A] text-white text-xs font-bold hover:bg-[#1E3E69] disabled:opacity-50 cursor-pointer"
              >
                {savingShip ? "Saving…" : "Save Tracking & LR"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

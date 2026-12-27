"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Truck, Plus, Pencil, Trash2, Phone, ExternalLink, MapPin } from "lucide-react";
import { formatINR, formatISTDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Textarea } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";

interface CourierCompany {
  id: string;
  code: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  websiteUrl: string | null;
  trackingUrlTemplate: string | null;
  baseRate: string | number;
  freeAboveAmount: string | number | null;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  codAvailable: boolean;
  isActive: boolean;
  notes: string | null;
  _count: { shipments: number };
}

interface ShippingZone {
  id: string;
  code: string;
  name: string;
  isLocal: boolean;
  pincodes: string[];
  baseCharge: string | number;
  freeAboveAmount: string | number | null;
  codAvailable: boolean;
  codCharge: string | number;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  isActive: boolean;
}

interface ShipmentRow {
  id: string;
  orderId: string;
  courierName: string | null;
  awbNumber: string | null;
  trackingUrl: string | null;
  lrPhotoUrl: string | null;
  status: string;
  shippedAt: string | null;
  order: { id: string; orderNumber: string; orderStatus: string; address?: { city: string; pincode: string } | null };
}

interface LocalDeliveryRow {
  id: string;
  status: string;
  assignedStaffName: string | null;
  assignedStaffPhone: string | null;
  codCollected: boolean;
  order: { orderNumber: string; grandTotal: string | number; paymentMethod: string; address?: { recipientName: string; line1: string; pincode: string } | null };
}

const emptyCourier = () => ({
  code: "",
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  websiteUrl: "",
  trackingUrlTemplate: "",
  baseRate: "60",
  freeAboveAmount: "1499",
  estimatedDaysMin: "2",
  estimatedDaysMax: "5",
  codAvailable: true,
  isActive: true,
  notes: "",
});

export default function AdminDeliveryPage() {
  const { notify } = useAppContext();
  const [tab, setTab] = useState<"COURIERS" | "ZONES" | "SHIPMENTS" | "LOCAL">("COURIERS");
  const [couriers, setCouriers] = useState<CourierCompany[]>([]);
  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [shipments, setShipments] = useState<ShipmentRow[]>([]);
  const [localDeliveries, setLocalDeliveries] = useState<LocalDeliveryRow[]>([]);

  const [showCourierModal, setShowCourierModal] = useState(false);
  const [editingCourierId, setEditingCourierId] = useState<string | null>(null);
  const [courierForm, setCourierForm] = useState(emptyCourier());
  const [savingCourier, setSavingCourier] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CourierCompany | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [showZoneModal, setShowZoneModal] = useState(false);
  const [zoneForm, setZoneForm] = useState({
    code: "",
    name: "",
    isLocal: true,
    pincodesText: "523155, 523157",
    baseCharge: "30",
    freeAboveAmount: "499",
    codAvailable: true,
    codCharge: "0",
    estimatedDaysMin: "1",
    estimatedDaysMax: "2",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/v1/admin/delivery", { cache: "no-store" });
    if (res.ok) {
      const j = await res.json();
      setCouriers(j.data?.couriers ?? []);
      setZones(j.data?.zones ?? []);
      setShipments(j.data?.shipments ?? []);
      setLocalDeliveries(j.data?.localDeliveries ?? []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreateCourier = () => {
    setEditingCourierId(null);
    setCourierForm(emptyCourier());
    setShowCourierModal(true);
  };

  const openEditCourier = (c: CourierCompany) => {
    setEditingCourierId(c.id);
    setCourierForm({
      code: c.code,
      name: c.name,
      contactPerson: c.contactPerson || "",
      phone: c.phone || "",
      email: c.email || "",
      websiteUrl: c.websiteUrl || "",
      trackingUrlTemplate: c.trackingUrlTemplate || "",
      baseRate: String(Number(c.baseRate)),
      freeAboveAmount: c.freeAboveAmount !== null ? String(Number(c.freeAboveAmount)) : "",
      estimatedDaysMin: String(c.estimatedDaysMin),
      estimatedDaysMax: String(c.estimatedDaysMax),
      codAvailable: c.codAvailable,
      isActive: c.isActive,
      notes: c.notes || "",
    });
    setShowCourierModal(true);
  };

  const saveCourier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCourier(true);
    try {
      const payload = {
        ...courierForm,
        baseRate: Number(courierForm.baseRate),
        freeAboveAmount: courierForm.freeAboveAmount ? Number(courierForm.freeAboveAmount) : null,
        estimatedDaysMin: Number(courierForm.estimatedDaysMin),
        estimatedDaysMax: Number(courierForm.estimatedDaysMax),
      };
      const url = editingCourierId
        ? `/api/v1/admin/couriers/${editingCourierId}`
        : "/api/v1/admin/couriers";
      const res = await fetch(url, {
        method: editingCourierId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Could not save courier", "error");
        return;
      }
      notify(editingCourierId ? "Courier updated" : "Courier added", "success");
      setShowCourierModal(false);
      load();
    } finally {
      setSavingCourier(false);
    }
  };

  const toggleCourierActive = async (c: CourierCompany) => {
    const res = await fetch(`/api/v1/admin/couriers/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    if (res.ok) {
      notify(`${c.name} marked ${!c.isActive ? "ACTIVE" : "INACTIVE"}`, "info");
      load();
    }
  };

  const confirmDeleteCourier = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/v1/admin/couriers/${deleteTarget.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Delete failed", "error");
        return;
      }
      notify(
        json.data?.deactivated
          ? `${deleteTarget.name} deactivated (linked to historical shipments)`
          : `${deleteTarget.name} deleted`,
        "success"
      );
      setDeleteTarget(null);
      load();
    } finally {
      setDeleting(false);
    }
  };

  const saveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    const pincodes = zoneForm.pincodesText
      .split(/[\s,]+/)
      .map((x) => x.trim())
      .filter((x) => /^\d{6}$/.test(x));
    const res = await fetch("/api/v1/admin/delivery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: zoneForm.code,
        name: zoneForm.name,
        isLocal: zoneForm.isLocal,
        pincodes,
        baseCharge: Number(zoneForm.baseCharge),
        freeAboveAmount: zoneForm.freeAboveAmount ? Number(zoneForm.freeAboveAmount) : null,
        codAvailable: zoneForm.codAvailable,
        codCharge: Number(zoneForm.codCharge),
        estimatedDaysMin: Number(zoneForm.estimatedDaysMin),
        estimatedDaysMax: Number(zoneForm.estimatedDaysMax),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Failed to save zone", "error");
      return;
    }
    notify("Shipping zone saved!", "success");
    setShowZoneModal(false);
    load();
  };

  const updateLocalDelivery = async (id: string, status: string, codCollected?: boolean) => {
    const res = await fetch("/api/v1/admin/delivery", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ localDeliveryId: id, status, codCollected }),
    });
    if (res.ok) {
      notify(`Local delivery marked ${status}`, "success");
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#142B4A] flex items-center gap-2">
            <Truck className="h-5 w-5 text-[#D6AD62]" /> Delivery &amp; Courier Management
          </h2>
          <p className="text-xs text-[#5C6777]">
            Manage courier companies, tracking URL templates, rates, shipping zones, LR shipments &amp; local runners.
          </p>
        </div>
        <div className="flex gap-2">
          {tab === "ZONES" ? (
            <button type="button" onClick={() => setShowZoneModal(true)} className="h-10 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
              <Plus className="h-4 w-4" /> Add / Edit Zone
            </button>
          ) : (
            <button type="button" onClick={openCreateCourier} className="h-10 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
              <Plus className="h-4 w-4" /> Add Courier Company
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "COURIERS" as const, label: `Courier Companies (${couriers.length})` },
          { key: "ZONES" as const, label: `Shipping Zones (${zones.length})` },
          { key: "SHIPMENTS" as const, label: `Shipments (${shipments.length})` },
          { key: "LOCAL" as const, label: `Local Deliveries (${localDeliveries.length})` },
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

      {tab === "COURIERS" && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {couriers.map((c) => (
            <div key={c.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-base text-[#142B4A]">{c.name}</p>
                  <p className="font-mono text-[10px] text-[#5C6777]">{c.code} • {c._count.shipments} shipment(s)</p>
                </div>
                <button type="button" onClick={() => toggleCourierActive(c)} className="cursor-pointer">
                  <Badge variant={c.isActive ? "success" : "muted"}>{c.isActive ? "ACTIVE" : "INACTIVE"}</Badge>
                </button>
              </div>
              <p className="text-[#5C6777]">
                Rate: <strong className="text-[#142B4A]">{formatINR(c.baseRate)}</strong>
                {c.freeAboveAmount ? ` (Free above ${formatINR(c.freeAboveAmount)})` : ""} • ETA {c.estimatedDaysMin}–{c.estimatedDaysMax} days
              </p>
              {c.phone && (
                <a href={`tel:${c.phone}`} className="text-[#142B4A] font-semibold hover:underline inline-flex items-center gap-1">
                  <Phone className="h-3 w-3 text-emerald-600" /> {c.contactPerson ? `${c.contactPerson}: ` : ""}{c.phone}
                </a>
              )}
              {c.trackingUrlTemplate && (
                <p className="text-[10px] font-mono text-slate-500 truncate">{c.trackingUrlTemplate}</p>
              )}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => openEditCourier(c)} className="h-8 px-3 rounded-lg bg-[#F3F5F8] text-[#142B4A] font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Pencil className="h-3 w-3" /> Edit
                </button>
                <button type="button" onClick={() => setDeleteTarget(c)} className="h-8 px-3 rounded-lg bg-red-50 text-red-600 font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Trash2 className="h-3 w-3" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "ZONES" && (
        <div className="grid md:grid-cols-2 gap-4">
          {zones.map((z) => (
            <div key={z.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <p className="font-bold text-base text-[#142B4A] flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#D6AD62]" /> {z.name}
                </p>
                <Badge variant={z.isActive ? "success" : "muted"}>{z.isLocal ? "LOCAL" : "COURIER"}</Badge>
              </div>
              <p className="font-mono text-[10px] text-[#5C6777]">{z.code}</p>
              <p>Charge: <strong>{formatINR(z.baseCharge)}</strong> • Free above: <strong>{z.freeAboveAmount ? formatINR(z.freeAboveAmount) : "—"}</strong></p>
              <p>COD: <strong>{z.codAvailable ? `Yes (${formatINR(z.codCharge)})` : "No"}</strong> • ETA: {z.estimatedDaysMin}–{z.estimatedDaysMax} day(s)</p>
              <p className="text-[#5C6777]">Pincodes: {z.pincodes.length ? z.pincodes.join(", ") : "All serviceable India pincodes"}</p>
            </div>
          ))}
        </div>
      )}

      {tab === "SHIPMENTS" && (
        <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 font-bold">Order #</th>
                <th className="px-4 py-3 font-bold">Courier</th>
                <th className="px-4 py-3 font-bold">Tracking / LR ID</th>
                <th className="px-4 py-3 font-bold">Links</th>
                <th className="px-4 py-3 font-bold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shipments.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-[#5C6777]">No shipments assigned yet. Use Orders → Add Courier / LR.</td></tr>
              ) : (
                shipments.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-mono font-bold text-[#142B4A]">{s.order.orderNumber}</td>
                    <td className="px-4 py-3">{s.courierName || "—"}</td>
                    <td className="px-4 py-3 font-mono">{s.awbNumber || "—"}</td>
                    <td className="px-4 py-3 space-x-3">
                      {s.trackingUrl && <a href={s.trackingUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 font-bold hover:underline inline-flex items-center gap-0.5">Track <ExternalLink className="h-3 w-3" /></a>}
                      {s.lrPhotoUrl && <a href={s.lrPhotoUrl} target="_blank" rel="noopener noreferrer" className="text-[#8B6722] font-bold hover:underline">LR Photo ↗</a>}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="navy">{s.status}</Badge>
                      {s.shippedAt && <p className="text-[10px] text-[#5C6777] mt-0.5">{formatISTDateTime(s.shippedAt)}</p>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "LOCAL" && (
        <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 font-bold">Order #</th>
                <th className="px-4 py-3 font-bold">Address</th>
                <th className="px-4 py-3 font-bold">Runner</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold text-right">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {localDeliveries.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-[#5C6777]">No local deliveries yet.</td></tr>
              ) : (
                localDeliveries.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-3 font-mono font-bold text-[#142B4A]">{d.order.orderNumber}</td>
                    <td className="px-4 py-3">{d.order.address?.recipientName} • {d.order.address?.line1} ({d.order.address?.pincode})</td>
                    <td className="px-4 py-3">{d.assignedStaffName || "Unassigned"}</td>
                    <td className="px-4 py-3"><Badge variant={d.status === "DELIVERED" ? "success" : "warning"}>{d.status}</Badge></td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      {d.status !== "DELIVERED" && (
                        <>
                          <button type="button" onClick={() => updateLocalDelivery(d.id, "OUT_FOR_DELIVERY")} className="px-2.5 py-1 rounded-lg bg-[#D6AD62] text-[#142B4A] font-bold cursor-pointer">Out</button>
                          <button type="button" onClick={() => updateLocalDelivery(d.id, "DELIVERED", d.order.paymentMethod === "COD")} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">Delivered</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Courier Modal */}
      {showCourierModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <form onSubmit={saveCourier} className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 my-8 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-2xl font-bold text-[#142B4A]">{editingCourierId ? "Edit Courier" : "Add Courier Company"}</h3>
              <button type="button" onClick={() => setShowCourierModal(false)} className="text-2xl font-bold text-slate-400 cursor-pointer">×</button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label>Code</Label><Input required disabled={Boolean(editingCourierId)} placeholder="DTDC" value={courierForm.code} onChange={(e) => setCourierForm({ ...courierForm, code: e.target.value })} /></div>
              <div><Label>Company Name</Label><Input required placeholder="DTDC Courier" value={courierForm.name} onChange={(e) => setCourierForm({ ...courierForm, name: e.target.value })} /></div>
              <div><Label>Contact Person</Label><Input value={courierForm.contactPerson} onChange={(e) => setCourierForm({ ...courierForm, contactPerson: e.target.value })} /></div>
              <div><Label>Phone</Label><Input value={courierForm.phone} onChange={(e) => setCourierForm({ ...courierForm, phone: e.target.value })} /></div>
              <div><Label>Email</Label><Input type="email" value={courierForm.email} onChange={(e) => setCourierForm({ ...courierForm, email: e.target.value })} /></div>
              <div><Label>Website URL</Label><Input value={courierForm.websiteUrl} onChange={(e) => setCourierForm({ ...courierForm, websiteUrl: e.target.value })} /></div>
              <div className="sm:col-span-2">
                <Label>Tracking URL Template (use {"{trackingId}"})</Label>
                <Input placeholder="https://www.dtdc.in/tracking?id={trackingId}" value={courierForm.trackingUrlTemplate} onChange={(e) => setCourierForm({ ...courierForm, trackingUrlTemplate: e.target.value })} />
              </div>
              <div><Label>Base Rate (₹)</Label><Input type="number" min="0" step="0.01" value={courierForm.baseRate} onChange={(e) => setCourierForm({ ...courierForm, baseRate: e.target.value })} /></div>
              <div><Label>Free Above (₹, opt)</Label><Input type="number" min="0" value={courierForm.freeAboveAmount} onChange={(e) => setCourierForm({ ...courierForm, freeAboveAmount: e.target.value })} /></div>
              <div><Label>Min Days</Label><Input type="number" min="1" value={courierForm.estimatedDaysMin} onChange={(e) => setCourierForm({ ...courierForm, estimatedDaysMin: e.target.value })} /></div>
              <div><Label>Max Days</Label><Input type="number" min="1" value={courierForm.estimatedDaysMax} onChange={(e) => setCourierForm({ ...courierForm, estimatedDaysMax: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label>Notes</Label><Textarea value={courierForm.notes} onChange={(e) => setCourierForm({ ...courierForm, notes: e.target.value })} /></div>
            </div>
            <div className="flex gap-5 text-xs font-semibold text-[#142B4A]">
              <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={courierForm.codAvailable} onChange={(e) => setCourierForm({ ...courierForm, codAvailable: e.target.checked })} className="accent-[#142B4A]" /> COD Available</label>
              <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={courierForm.isActive} onChange={(e) => setCourierForm({ ...courierForm, isActive: e.target.checked })} className="accent-[#142B4A]" /> Active</label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setShowCourierModal(false)} className="h-10 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer">Cancel</button>
              <button type="submit" disabled={savingCourier} className="h-10 px-6 rounded-xl bg-[#142B4A] text-white text-xs font-bold cursor-pointer disabled:opacity-50">{savingCourier ? "Saving…" : "Save Courier"}</button>
            </div>
          </form>
        </div>
      )}

      {/* Shipping Zone Modal */}
      {showZoneModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={saveZone} className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-xl font-bold text-[#142B4A]">Add / Update Shipping Zone</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label>Code</Label><Input required placeholder="CHIRALA-LOCAL" value={zoneForm.code} onChange={(e) => setZoneForm({ ...zoneForm, code: e.target.value })} /></div>
              <div><Label>Zone Name</Label><Input required value={zoneForm.name} onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label>Pincodes (comma separated)</Label><Input value={zoneForm.pincodesText} onChange={(e) => setZoneForm({ ...zoneForm, pincodesText: e.target.value })} /></div>
              <div><Label>Base Charge ₹</Label><Input type="number" min="0" value={zoneForm.baseCharge} onChange={(e) => setZoneForm({ ...zoneForm, baseCharge: e.target.value })} /></div>
              <div><Label>Free Above ₹</Label><Input type="number" min="0" value={zoneForm.freeAboveAmount} onChange={(e) => setZoneForm({ ...zoneForm, freeAboveAmount: e.target.value })} /></div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer"><input type="checkbox" checked={zoneForm.isLocal} onChange={(e) => setZoneForm({ ...zoneForm, isLocal: e.target.checked })} className="accent-[#142B4A]" /> Local Delivery Zone</label>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowZoneModal(false)} className="h-9 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold cursor-pointer">Save Zone</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Courier Company?"
        message={`Delete "${deleteTarget?.name}"? If historical shipments exist, it will be soft-deactivated instead of hard-deleted.`}
        confirmLabel="Delete Courier"
        busy={deleting}
        onConfirm={confirmDeleteCourier}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

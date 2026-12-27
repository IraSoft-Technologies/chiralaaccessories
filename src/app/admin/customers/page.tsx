"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Users, Search, Download, Phone, Mail, Eye, MessageCircle, Bell, BellOff } from "lucide-react";
import { formatINR, formatISTDate, formatISTDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";

interface CustomerRow {
  id: string;
  customerCode: string;
  fullName: string;
  mobileNumber: string | null;
  email: string | null;
  status: string;
  flashSaleEmailOptIn: boolean;
  marketingOptIn: boolean;
  unsubscribedAt: string | null;
  createdAt: string;
  memberships: { plan: { name: string } }[];
  _count: { orders: number; addresses: number };
}

interface CustomerDetail extends CustomerRow {
  consentAt: string | null;
  subscriptionNotes: string | null;
  addresses: { id: string; label: string; recipientName: string; line1: string; city: string; state: string; pincode: string }[];
  orders: { id: string; orderNumber: string; orderStatus: string; paymentStatus: string; paymentMethod: string; grandTotal: string | number; createdAt: string }[];
  subscriptionLogs: { id: string; channel: string; previousState: boolean; newState: boolean; source: string; reason: string | null; createdAt: string; changedByAdmin?: { fullName: string } | null }[];
}

export default function AdminCustomersPage() {
  const { notify } = useAppContext();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [stats, setStats] = useState({ total: 0, totalSubscribed: 0, totalActiveMembers: 0 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [membershipFilter, setMembershipFilter] = useState("ALL");
  const [flashFilter, setFlashFilter] = useState("ALL");

  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [subReason, setSubReason] = useState("");
  const [busyUpdate, setBusyUpdate] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ page: String(page), limit: "25" });
      if (q.trim()) sp.set("q", q.trim());
      if (statusFilter !== "ALL") sp.set("status", statusFilter);
      if (membershipFilter !== "ALL") sp.set("membership", membershipFilter);
      if (flashFilter !== "ALL") sp.set("flashEmail", flashFilter);

      const res = await fetch(`/api/v1/admin/customers?${sp.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Could not load customers", "error");
        return;
      }
      setCustomers(json.data?.customers ?? []);
      setStats(json.data?.stats ?? { total: 0, totalSubscribed: 0, totalActiveMembers: 0 });
      setTotalPages(json.meta?.totalPages ?? 1);
    } finally {
      setLoading(false);
    }
  }, [page, q, statusFilter, membershipFilter, flashFilter, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const openProfile = async (id: string) => {
    const res = await fetch(`/api/v1/admin/customers/${id}`, { cache: "no-store" });
    const json = await res.json();
    if (res.ok) {
      setDetail(json.data.customer);
      setSubReason("");
    } else {
      notify(json.error?.message || "Could not load customer profile", "error");
    }
  };

  const updateCustomer = async (id: string, body: Record<string, unknown>, msg: string) => {
    setBusyUpdate(true);
    try {
      const res = await fetch(`/api/v1/admin/customers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Update failed", "error");
        return;
      }
      notify(msg, "success");
      load();
      if (detail?.id === id) {
        openProfile(id);
      }
    } finally {
      setBusyUpdate(false);
    }
  };

  const exportCsv = () => {
    const sp = new URLSearchParams();
    if (q.trim()) sp.set("q", q.trim());
    if (statusFilter !== "ALL") sp.set("status", statusFilter);
    if (flashFilter !== "ALL") sp.set("flashEmail", flashFilter);
    window.open(`/api/v1/admin/customers/export?${sp.toString()}`, "_blank");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#142B4A] flex items-center gap-2">
            <Users className="h-5 w-5 text-[#D6AD62]" /> Customer Management
          </h2>
          <p className="text-xs text-[#5C6777]">
            Profiles, direct call/email links, order history, Excel/CSV export &amp; Flash Sale email consent records.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="h-10 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-2 hover:bg-[#1E3E69] cursor-pointer"
        >
          <Download className="h-4 w-4" /> Export CSV / Excel
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-[11px] font-bold uppercase text-[#5C6777]">Total Customers</p>
          <p className="text-2xl font-extrabold text-[#142B4A]">{stats.total}</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-[11px] font-bold uppercase text-[#5C6777]">Flash Sale Email Opt-In</p>
          <p className="text-2xl font-extrabold text-emerald-700">{stats.totalSubscribed}</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-[11px] font-bold uppercase text-[#5C6777]">Active Paid Members</p>
          <p className="text-2xl font-extrabold text-[#8B6722]">{stats.totalActiveMembers}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="grid sm:grid-cols-4 gap-3">
        <div className="relative sm:col-span-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input placeholder="Search name, phone, email..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="pl-9 bg-white" />
        </div>
        <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </Select>
        <Select value={membershipFilter} onChange={(e) => { setMembershipFilter(e.target.value); setPage(1); }}>
          <option value="ALL">All Memberships</option>
          <option value="ACTIVE">Active Paid Member</option>
          <option value="NONE">Regular Customer</option>
        </Select>
        <Select value={flashFilter} onChange={(e) => { setFlashFilter(e.target.value); setPage(1); }}>
          <option value="ALL">All Email Subscriptions</option>
          <option value="SUBSCRIBED">Flash Email Subscribed</option>
          <option value="UNSUBSCRIBED">Unsubscribed</option>
        </Select>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3 font-bold">Customer</th>
              <th className="px-4 py-3 font-bold">Contact &amp; Call</th>
              <th className="px-4 py-3 font-bold">Orders / Plan</th>
              <th className="px-4 py-3 font-bold">Flash Sale Email</th>
              <th className="px-4 py-3 font-bold">Status</th>
              <th className="px-4 py-3 font-bold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-[#5C6777]">Loading customers…</td></tr>
            ) : customers.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-[#5C6777]">No customers found matching filters.</td></tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id} className="hover:bg-[#F3F5F8]/40">
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#142B4A]">{c.fullName}</p>
                    <p className="font-mono text-[10px] text-[#5C6777]">{c.customerCode} • {formatISTDate(c.createdAt)}</p>
                  </td>
                  <td className="px-4 py-3 space-y-1">
                    {c.mobileNumber && (
                      <div className="flex items-center gap-2">
                        <a href={`tel:+91${c.mobileNumber}`} className="text-[#142B4A] font-semibold hover:underline inline-flex items-center gap-1">
                          <Phone className="h-3 w-3 text-emerald-600" /> +91 {c.mobileNumber}
                        </a>
                        <a href={`https://wa.me/91${c.mobileNumber}`} target="_blank" rel="noopener noreferrer" className="text-emerald-700 hover:underline inline-flex items-center gap-0.5 text-[10px]">
                          <MessageCircle className="h-3 w-3" /> WA
                        </a>
                      </div>
                    )}
                    {c.email && (
                      <a href={`mailto:${c.email}`} className="text-[#5C6777] hover:underline inline-flex items-center gap-1">
                        <Mail className="h-3 w-3" /> {c.email}
                      </a>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#142B4A]">{c._count.orders} order(s)</p>
                    <p className="text-[10px] text-[#8B6722] font-semibold">{c.memberships[0]?.plan.name || "Regular"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={c.flashSaleEmailOptIn ? "success" : "muted"}>
                      {c.flashSaleEmailOptIn ? "SUBSCRIBED" : "UNSUBSCRIBED"}
                    </Badge>
                    {c.unsubscribedAt && !c.flashSaleEmailOptIn && (
                      <p className="text-[10px] text-[#5C6777] mt-0.5">Opted out {formatISTDate(c.unsubscribedAt)}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={c.status === "ACTIVE" ? "navy" : "danger"}>{c.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button type="button" onClick={() => openProfile(c.id)} className="text-[#142B4A] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer">
                      <Eye className="h-3.5 w-3.5" /> View Profile
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="h-9 px-4 rounded-xl bg-white border border-slate-200 disabled:opacity-40 cursor-pointer">← Previous</button>
          <span className="font-semibold text-[#5C6777]">Page {page} of {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="h-9 px-4 rounded-xl bg-white border border-slate-200 disabled:opacity-40 cursor-pointer">Next →</button>
        </div>
      )}

      {/* Customer Profile Drawer / Modal */}
      {detail && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 space-y-5 my-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="font-mono text-xs text-[#8B6722]">{detail.customerCode}</p>
                <h3 className="font-display text-2xl font-bold text-[#142B4A]">{detail.fullName}</h3>
                <div className="flex flex-wrap gap-3 text-xs text-[#5C6777] mt-1">
                  {detail.mobileNumber && (
                    <a href={`tel:+91${detail.mobileNumber}`} className="text-[#142B4A] font-semibold hover:underline inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5 text-emerald-600" /> Call +91 {detail.mobileNumber}
                    </a>
                  )}
                  {detail.email && (
                    <a href={`mailto:${detail.email}`} className="hover:underline inline-flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5" /> {detail.email}
                    </a>
                  )}
                </div>
              </div>
              <button type="button" onClick={() => setDetail(null)} className="text-2xl font-bold text-slate-400 cursor-pointer">×</button>
            </div>

            {/* Subscription & Status Controls */}
            <div className="rounded-2xl bg-[#F3F5F8] p-4 space-y-3 text-xs">
              <p className="font-bold text-[#142B4A] uppercase tracking-wider text-[10px]">
                Account Status &amp; Consent Management (never auto-resubscribes)
              </p>
              <div>
                <Label>Reason / Consent Note</Label>
                <Input placeholder="e.g. Customer requested unsubscribe over phone" value={subReason} onChange={(e) => setSubReason(e.target.value)} className="bg-white" />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyUpdate}
                  onClick={() =>
                    updateCustomer(
                      detail.id,
                      { flashSaleEmailOptIn: !detail.flashSaleEmailOptIn, reason: subReason || undefined },
                      detail.flashSaleEmailOptIn ? "Unsubscribed from Flash Sale emails" : "Subscribed with logged consent"
                    )
                  }
                  className={`h-9 px-3.5 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    detail.flashSaleEmailOptIn
                      ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  }`}
                >
                  {detail.flashSaleEmailOptIn ? <><BellOff className="h-3.5 w-3.5" /> Unsubscribe Flash Emails</> : <><Bell className="h-3.5 w-3.5" /> Subscribe Flash Emails</>}
                </button>
                <button
                  type="button"
                  disabled={busyUpdate}
                  onClick={() =>
                    updateCustomer(
                      detail.id,
                      { status: detail.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE", reason: subReason || undefined },
                      detail.status === "ACTIVE" ? "Customer suspended & sessions revoked" : "Customer reactivated"
                    )
                  }
                  className={`h-9 px-3.5 rounded-xl font-bold cursor-pointer ${
                    detail.status === "ACTIVE"
                      ? "bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
                      : "bg-[#142B4A] text-white"
                  }`}
                >
                  {detail.status === "ACTIVE" ? "Suspend Customer" : "Reactivate Customer"}
                </button>
              </div>
            </div>

            {/* Order History */}
            <div className="space-y-2">
              <h4 className="font-bold text-sm text-[#142B4A]">Order History ({detail.orders.length})</h4>
              {detail.orders.length === 0 ? (
                <p className="text-xs text-[#5C6777]">No orders yet.</p>
              ) : (
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-48 overflow-y-auto text-xs">
                  {detail.orders.map((o) => (
                    <div key={o.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-mono font-bold text-[#142B4A]">{o.orderNumber}</p>
                        <p className="text-[10px] text-[#5C6777]">{formatISTDateTime(o.createdAt)} • {o.paymentMethod}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="muted">{o.orderStatus}</Badge>
                        <span className="font-extrabold">{formatINR(o.grandTotal)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Immutable Consent & Unsubscribe History */}
            <div className="space-y-2">
              <h4 className="font-bold text-sm text-[#142B4A]">Consent &amp; Unsubscribe Audit Log ({detail.subscriptionLogs.length})</h4>
              {detail.subscriptionLogs.length === 0 ? (
                <p className="text-xs text-[#5C6777]">No subscription changes recorded yet.</p>
              ) : (
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-40 overflow-y-auto text-[11px]">
                  {detail.subscriptionLogs.map((log) => (
                    <div key={log.id} className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        <strong>{log.channel}</strong>: {log.previousState ? "ON" : "OFF"} →{" "}
                        <strong className={log.newState ? "text-emerald-700" : "text-amber-800"}>
                          {log.newState ? "SUBSCRIBED" : "UNSUBSCRIBED"}
                        </strong>
                        {log.reason ? ` — ${log.reason}` : ""}
                      </span>
                      <span className="text-[#5C6777]">
                        {log.changedByAdmin?.fullName || log.source} • {formatISTDateTime(log.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

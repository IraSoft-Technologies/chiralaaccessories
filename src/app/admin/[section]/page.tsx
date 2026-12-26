"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";

const SECTION_CONFIG: Record<
  string,
  { title: string; subtitle: string; endpoint: string; dataKey: string }
> = {
  categories: {
    title: "Categories & Subcategories",
    subtitle: "Dynamic product hierarchy managed centrally.",
    endpoint: "/api/v1/admin/categories",
    dataKey: "categories",
  },
  customers: {
    title: "Registered Customers",
    subtitle: "Website-registered customer accounts (no WhatsApp group auto-import).",
    endpoint: "/api/v1/admin/customers",
    dataKey: "customers",
  },
  delivery: {
    title: "Local Delivery & Shipments",
    subtitle: "Chirala local delivery zones and Shiprocket courier tracking.",
    endpoint: "/api/v1/admin/delivery",
    dataKey: "zones",
  },
  promotions: {
    title: "Coupons, Promotions & Banners",
    subtitle: "Dynamic homepage banners and announcement strips.",
    endpoint: "/api/v1/admin/promotions",
    dataKey: "banners",
  },
  notifications: {
    title: "Notifications & Delivery Logs",
    subtitle: "WhatsApp, SMS & Email transactional message audit logs.",
    endpoint: "/api/v1/admin/notifications",
    dataKey: "notifications",
  },
  users: {
    title: "Admin Users & RBAC Roles",
    subtitle: "Role-based access matrix for multi-administrator expansion.",
    endpoint: "/api/v1/admin/users",
    dataKey: "users",
  },
  settings: {
    title: "Website & Integration Settings",
    subtitle: "Business info, pricing precedence & payment configuration.",
    endpoint: "/api/v1/admin/settings",
    dataKey: "settings",
  },
  "audit-logs": {
    title: "Administrator Audit Logs",
    subtitle: "Immutable record of price changes, stock edits, approvals & logins.",
    endpoint: "/api/v1/admin/audit-logs",
    dataKey: "logs",
  },
};

export default function AdminDynamicSectionPage() {
  const params = useParams<{ section: string }>();
  const section = params?.section || "";
  const cfg = SECTION_CONFIG[section];
  const [payload, setPayload] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!cfg) return;
    fetch(cfg.endpoint, { cache: "no-store" })
      .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => {
        if (!ok) setError(j.error?.message || "Access denied or database unavailable.");
        else setPayload(j.data);
      })
      .catch(() => setError("Unable to reach API endpoint."));
  }, [cfg]);

  if (!cfg) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center text-sm text-[#5C6777]">
        Unknown admin module.
      </div>
    );
  }

  const rows = Array.isArray(payload?.[cfg.dataKey])
    ? (payload[cfg.dataKey] as Record<string, unknown>[])
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#142B4A]">
          {cfg.title}
        </h2>
        <p className="text-xs text-[#5C6777]">{cfg.subtitle}</p>
      </div>

      {error ? (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-6 text-xs text-red-700 font-medium">
          {error}
        </div>
      ) : !payload ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-xs text-[#5C6777]">
          Loading {cfg.title.toLowerCase()}…
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-xs text-[#5C6777]">
          No records found yet for {cfg.title}.
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
          {rows.slice(0, 50).map((row, idx) => (
            <div key={String(row.id ?? row.key ?? idx)} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5 min-w-0">
                <p className="font-bold text-[#142B4A] truncate">
                  {String(row.name ?? row.title ?? row.fullName ?? row.email ?? row.action ?? row.key ?? row.eventCode ?? `Record #${idx + 1}`)}
                </p>
                <p className="text-[#5C6777] truncate">
                  {String(row.summary ?? row.description ?? row.slug ?? row.mobileNumber ?? row.body ?? "")}
                </p>
              </div>
              <Badge variant="muted">
                {String(row.status ?? row.code ?? (row.isActive === false ? "INACTIVE" : "ACTIVE"))}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

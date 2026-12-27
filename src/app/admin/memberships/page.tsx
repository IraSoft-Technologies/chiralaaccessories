"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Crown } from "lucide-react";
import { formatINR, formatISTDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useAppContext } from "@/components/providers/app-providers";

interface MemberRow {
  id: string;
  membershipNumber: string;
  status: string;
  paymentStatus: string;
  feeSnapshot: string | number;
  endDate: string | null;
  customer: { fullName: string; mobileNumber: string | null; email?: string | null };
  plan: { name: string; validityDays: number };
}

interface PlanRow {
  id: string;
  code: string;
  name: string;
  fee: string | number;
  validityDays: number;
  isActive: boolean;
  _count: { memberships: number };
}

export default function AdminMembershipsPage() {
  const { notify } = useAppContext();
  const [memberships, setMemberships] = useState<MemberRow[]>([]);
  const [plans, setPlans] = useState<PlanRow[]>([]);

  const load = useCallback(async () => {
    const [mRes, pRes] = await Promise.all([
      fetch("/api/v1/admin/memberships"),
      fetch("/api/v1/admin/membership-plans"),
    ]);
    if (mRes.ok) setMemberships((await mRes.json()).data?.memberships ?? []);
    if (pRes.ok) setPlans((await pRes.json()).data?.plans ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (membershipId: string, action: "ACTIVATE" | "EXTEND" | "SUSPEND" | "CANCEL") => {
    const res = await fetch("/api/v1/admin/memberships", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        membershipId,
        action,
        extendDays: action === "EXTEND" ? 30 : undefined,
        reason: `Admin triggered ${action} from console`,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Action failed", "error");
      return;
    }
    notify(`Membership updated (${action})`, "success");
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#142B4A] flex items-center gap-2">
          <Crown className="h-5 w-5 text-[#D6AD62]" /> Membership Management
        </h2>
        <p className="text-xs text-[#5C6777]">
          Approve payments, activate, extend, suspend or cancel customer memberships.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        {plans.map((pl) => (
          <div key={pl.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#142B4A]">{pl.name}</span>
              <Badge variant={pl.isActive ? "success" : "muted"}>
                {pl.isActive ? "ACTIVE" : "INACTIVE"}
              </Badge>
            </div>
            <p className="text-2xl font-extrabold text-[#142B4A]">{formatINR(pl.fee)}</p>
            <p className="text-xs text-[#5C6777]">
              {pl.validityDays} days • {pl._count.memberships} subscriber(s)
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3 font-bold">Membership #</th>
              <th className="px-4 py-3 font-bold">Customer</th>
              <th className="px-4 py-3 font-bold">Plan</th>
              <th className="px-4 py-3 font-bold">Status</th>
              <th className="px-4 py-3 font-bold">Expiry</th>
              <th className="px-4 py-3 font-bold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {memberships.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-[#5C6777]">
                  No membership records yet.
                </td>
              </tr>
            ) : (
              memberships.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 font-mono font-bold text-[#142B4A]">{m.membershipNumber}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{m.customer.fullName}</p>
                    <p className="text-[10px] text-[#5C6777]">{m.customer.mobileNumber || m.customer.email || "—"}</p>
                  </td>
                  <td className="px-4 py-3">{m.plan.name} ({formatINR(m.feeSnapshot)})</td>
                  <td className="px-4 py-3">
                    <Badge variant={m.status === "ACTIVE" ? "success" : m.status === "PENDING" ? "warning" : "danger"}>
                      {m.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">{m.endDate ? formatISTDate(m.endDate) : "—"}</td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    {m.status === "PENDING" && (
                      <button type="button" onClick={() => act(m.id, "ACTIVATE")} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">
                        Approve
                      </button>
                    )}
                    <button type="button" onClick={() => act(m.id, "EXTEND")} className="px-2.5 py-1 rounded-lg bg-[#D6AD62] text-[#142B4A] font-bold cursor-pointer">
                      +30d
                    </button>
                    {m.status === "ACTIVE" && (
                      <button type="button" onClick={() => act(m.id, "SUSPEND")} className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold cursor-pointer">
                        Suspend
                      </button>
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

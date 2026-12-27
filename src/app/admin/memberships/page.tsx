"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Crown, Pencil, Plus } from "lucide-react";
import { formatINR, formatISTDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Textarea } from "@/components/ui/input";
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
  description: string;
  fee: string | number;
  validityDays: number;
  isPopular: boolean;
  isActive: boolean;
  freeLocalDelivery: boolean;
  flashSaleEarlyAccess: boolean;
  benefits: { id: string; label: string }[];
  _count: { memberships: number };
}

const emptyPlanForm = () => ({
  code: "",
  name: "",
  description: "",
  fee: "",
  validityDays: "30",
  isPopular: false,
  isActive: true,
  freeLocalDelivery: false,
  flashSaleEarlyAccess: false,
  benefitsText: "",
});

export default function AdminMembershipsPage() {
  const { notify } = useAppContext();
  const [memberships, setMemberships] = useState<MemberRow[]>([]);
  const [plans, setPlans] = useState<PlanRow[]>([]);

  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planForm, setPlanForm] = useState(emptyPlanForm());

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

  const openCreatePlan = () => {
    setEditingPlanId(null);
    setPlanForm(emptyPlanForm());
    setShowPlanModal(true);
  };

  const openEditPlan = (pl: PlanRow) => {
    setEditingPlanId(pl.id);
    setPlanForm({
      code: pl.code,
      name: pl.name,
      description: pl.description || "",
      fee: String(Number(pl.fee)),
      validityDays: String(pl.validityDays),
      isPopular: pl.isPopular,
      isActive: pl.isActive,
      freeLocalDelivery: pl.freeLocalDelivery,
      flashSaleEarlyAccess: pl.flashSaleEarlyAccess,
      benefitsText: (pl.benefits ?? []).map((b) => b.label).join("\n"),
    });
    setShowPlanModal(true);
  };

  const savePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPlan(true);
    try {
      const benefits = planForm.benefitsText
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length >= 2);

      const payload = {
        ...(editingPlanId ? { id: editingPlanId } : { code: planForm.code.trim().toUpperCase() }),
        name: planForm.name.trim(),
        description: planForm.description.trim(),
        fee: Number(planForm.fee),
        validityDays: Number(planForm.validityDays),
        isPopular: planForm.isPopular,
        isActive: planForm.isActive,
        freeLocalDelivery: planForm.freeLocalDelivery,
        flashSaleEarlyAccess: planForm.flashSaleEarlyAccess,
        benefits,
      };

      const res = await fetch("/api/v1/admin/membership-plans", {
        method: editingPlanId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Could not save membership plan", "error");
        return;
      }
      notify(
        editingPlanId
          ? `Updated ${planForm.name} to ${formatINR(Number(planForm.fee))}`
          : `Created plan ${planForm.name}`,
        "success"
      );
      setShowPlanModal(false);
      load();
    } finally {
      setSavingPlan(false);
    }
  };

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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#142B4A] flex items-center gap-2">
            <Crown className="h-5 w-5 text-[#D6AD62]" /> Membership Management
          </h2>
          <p className="text-xs text-[#5C6777]">
            Edit membership prices, validity &amp; benefits, and manage customer memberships.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreatePlan}
          className="h-10 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-2 hover:bg-[#1E3E69] cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Plan
        </button>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        {plans.map((pl) => (
          <div key={pl.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#142B4A]">{pl.name}</span>
              <Badge variant={pl.isActive ? "success" : "muted"}>
                {pl.isActive ? "ACTIVE" : "INACTIVE"}
              </Badge>
            </div>
            <p className="text-2xl font-extrabold text-[#142B4A]">{formatINR(pl.fee)}</p>
            <p className="text-xs text-[#5C6777]">
              {pl.validityDays} days • {pl._count.memberships} subscriber(s)
            </p>
            <button
              type="button"
              onClick={() => openEditPlan(pl)}
              className="mt-2 h-8 px-3 rounded-lg bg-[#D6AD62]/20 text-[#8B6722] border border-[#D6AD62]/40 text-[11px] font-bold inline-flex items-center gap-1 hover:bg-[#D6AD62]/30 cursor-pointer"
            >
              <Pencil className="h-3 w-3" /> Edit Price / Plan
            </button>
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

      {/* Create / Edit Membership Plan Modal */}
      {showPlanModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <form
            onSubmit={savePlan}
            className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 my-8 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-2xl font-bold text-[#142B4A]">
                {editingPlanId ? "Edit Membership Plan" : "Create Membership Plan"}
              </h3>
              <button
                type="button"
                onClick={() => setShowPlanModal(false)}
                className="text-2xl font-bold text-slate-400 cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {!editingPlanId && (
                <div className="sm:col-span-2">
                  <Label>Plan Code</Label>
                  <Input
                    required
                    placeholder="e.g. CA-FEST-60"
                    value={planForm.code}
                    onChange={(e) => setPlanForm({ ...planForm, code: e.target.value })}
                  />
                </div>
              )}
              <div className="sm:col-span-2">
                <Label>Plan Name</Label>
                <Input
                  required
                  value={planForm.name}
                  onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                />
              </div>
              <div>
                <Label>Membership Price (₹)</Label>
                <Input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={planForm.fee}
                  onChange={(e) => setPlanForm({ ...planForm, fee: e.target.value })}
                />
              </div>
              <div>
                <Label>Validity (Days)</Label>
                <Input
                  required
                  type="number"
                  min="1"
                  max="3650"
                  value={planForm.validityDays}
                  onChange={(e) => setPlanForm({ ...planForm, validityDays: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Description</Label>
                <Textarea
                  required
                  value={planForm.description}
                  onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Benefits (one per line)</Label>
                <Textarea
                  rows={4}
                  placeholder={"Instant Member Price on all products\nFree local delivery in Chirala"}
                  value={planForm.benefitsText}
                  onChange={(e) => setPlanForm({ ...planForm, benefitsText: e.target.value })}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs font-semibold text-[#142B4A]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={planForm.isActive}
                  onChange={(e) => setPlanForm({ ...planForm, isActive: e.target.checked })}
                  className="accent-[#142B4A]"
                />
                Active
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={planForm.isPopular}
                  onChange={(e) => setPlanForm({ ...planForm, isPopular: e.target.checked })}
                  className="accent-[#142B4A]"
                />
                Mark Popular
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={planForm.freeLocalDelivery}
                  onChange={(e) => setPlanForm({ ...planForm, freeLocalDelivery: e.target.checked })}
                  className="accent-[#142B4A]"
                />
                Free Local Delivery
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={planForm.flashSaleEarlyAccess}
                  onChange={(e) => setPlanForm({ ...planForm, flashSaleEarlyAccess: e.target.checked })}
                  className="accent-[#142B4A]"
                />
                Early Flash Access
              </label>
            </div>

            <p className="text-[11px] text-[#5C6777]">
              Updating a plan price applies to new purchases and renewals; existing subscribers keep their historical fee snapshot.
            </p>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowPlanModal(false)}
                className="h-10 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPlan}
                className="h-10 px-6 rounded-xl bg-[#142B4A] text-white text-xs font-bold hover:bg-[#1E3E69] disabled:opacity-50 cursor-pointer"
              >
                {savingPlan ? "Saving…" : editingPlanId ? "Save Price & Plan" : "Create Plan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

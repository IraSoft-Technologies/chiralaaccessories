"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Shield, UserPlus, Pencil, Ban, KeyRound, Plus } from "lucide-react";
import { formatISTDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";

interface PermissionRow {
  id: string;
  code: string;
  module: string;
  description: string | null;
}

interface RoleRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  rolePermissions: { permission: PermissionRow }[];
  _count: { adminUsers: number };
}

interface StaffRow {
  id: string;
  email: string;
  fullName: string;
  mobileNumber: string | null;
  status: string;
  lastLoginAt: string | null;
  role: { id: string; code: string; name: string };
}

export default function AdminUsersPage() {
  const { notify } = useAppContext();
  const [tab, setTab] = useState<"STAFF" | "ROLES">("STAFF");
  const [users, setUsers] = useState<StaffRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [permissions, setPermissions] = useState<PermissionRow[]>([]);

  // Staff modal
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffRow | null>(null);
  const [staffForm, setStaffForm] = useState({
    email: "",
    fullName: "",
    mobileNumber: "",
    password: "",
    roleId: "",
    status: "ACTIVE",
  });

  // Role modal
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleRow | null>(null);
  const [roleForm, setRoleForm] = useState({
    code: "",
    name: "",
    description: "",
    permissionIds: [] as string[],
  });

  const [disableTarget, setDisableTarget] = useState<StaffRow | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/v1/admin/users", { cache: "no-store" });
    if (res.ok) {
      const j = await res.json();
      setUsers(j.data?.users ?? []);
      setRoles(j.data?.roles ?? []);
      setPermissions(j.data?.permissions ?? []);
      setStaffForm((f) => (f.roleId ? f : { ...f, roleId: j.data?.roles?.[0]?.id || "" }));
    } else {
      const err = await res.json().catch(() => ({}));
      notify(err.error?.message || "Access denied (Super Admin required)", "error");
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const saveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingStaff) {
      const payload: Record<string, unknown> = {
        fullName: staffForm.fullName.trim(),
        mobileNumber: staffForm.mobileNumber.trim() || null,
        roleId: staffForm.roleId,
        status: staffForm.status,
      };
      if (staffForm.password.trim()) {
        payload.newPassword = staffForm.password;
      }
      const res = await fetch(`/api/v1/admin/users/${editingStaff.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Update failed", "error");
        return;
      }
      notify("Staff account updated", "success");
    } else {
      const res = await fetch("/api/v1/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: staffForm.email.trim(),
          fullName: staffForm.fullName.trim(),
          mobileNumber: staffForm.mobileNumber.trim() || null,
          password: staffForm.password,
          roleId: staffForm.roleId,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Could not create staff account", "error");
        return;
      }
      notify("Employee account created!", "success");
    }
    setShowStaffModal(false);
    load();
  };

  const confirmDisable = async () => {
    if (!disableTarget) return;
    const res = await fetch(`/api/v1/admin/users/${disableTarget.id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Could not disable account", "error");
      return;
    }
    notify(`Disabled ${disableTarget.email} & revoked sessions`, "info");
    setDisableTarget(null);
    load();
  };

  const openEditRole = (r: RoleRow) => {
    setEditingRole(r);
    setRoleForm({
      code: r.code,
      name: r.name,
      description: r.description || "",
      permissionIds: r.rolePermissions.map((rp) => rp.permission.id),
    });
    setShowRoleModal(true);
  };

  const saveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(
      editingRole ? `/api/v1/admin/roles/${editingRole.id}` : "/api/v1/admin/roles",
      {
        method: editingRole ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(roleForm),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Could not save role", "error");
      return;
    }
    notify(editingRole ? "Role permissions updated" : "Role created", "success");
    setShowRoleModal(false);
    load();
  };

  const permsByModule = permissions.reduce<Record<string, PermissionRow[]>>((acc, p) => {
    acc[p.module] = acc[p.module] || [];
    acc[p.module]!.push(p);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#142B4A] flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#D6AD62]" /> Employee &amp; RBAC Management
          </h2>
          <p className="text-xs text-[#5C6777]">
            Create staff accounts, assign roles &amp; configure granular view/create/edit/delete/export/publish permissions.
          </p>
        </div>
        {tab === "STAFF" ? (
          <button
            type="button"
            onClick={() => {
              setEditingStaff(null);
              setStaffForm({ email: "", fullName: "", mobileNumber: "", password: "", roleId: roles[0]?.id || "", status: "ACTIVE" });
              setShowStaffModal(true);
            }}
            className="h-10 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" /> Add Employee
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setEditingRole(null);
              setRoleForm({ code: "", name: "", description: "", permissionIds: [] });
              setShowRoleModal(true);
            }}
            className="h-10 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Create Custom Role
          </button>
        )}
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={() => setTab("STAFF")} className={`h-9 px-4 rounded-xl text-xs font-bold cursor-pointer ${tab === "STAFF" ? "bg-[#142B4A] text-white" : "bg-white border border-slate-200 text-[#142B4A]"}`}>
          Staff Accounts ({users.length})
        </button>
        <button type="button" onClick={() => setTab("ROLES")} className={`h-9 px-4 rounded-xl text-xs font-bold cursor-pointer ${tab === "ROLES" ? "bg-[#142B4A] text-white" : "bg-white border border-slate-200 text-[#142B4A]"}`}>
          Roles &amp; Permissions ({roles.length})
        </button>
      </div>

      {tab === "STAFF" ? (
        <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 font-bold">Employee</th>
                <th className="px-4 py-3 font-bold">Role</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold">Last Login</th>
                <th className="px-4 py-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#142B4A]">{u.fullName}</p>
                    <p className="text-[11px] text-[#5C6777]">{u.email}{u.mobileNumber ? ` • ${u.mobileNumber}` : ""}</p>
                  </td>
                  <td className="px-4 py-3"><Badge variant="navy">{u.role.name}</Badge></td>
                  <td className="px-4 py-3"><Badge variant={u.status === "ACTIVE" ? "success" : "danger"}>{u.status}</Badge></td>
                  <td className="px-4 py-3 text-[#5C6777]">{u.lastLoginAt ? formatISTDateTime(u.lastLoginAt) : "Never"}</td>
                  <td className="px-4 py-3 text-right space-x-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStaff(u);
                        setStaffForm({
                          email: u.email,
                          fullName: u.fullName,
                          mobileNumber: u.mobileNumber || "",
                          password: "",
                          roleId: u.role.id,
                          status: u.status,
                        });
                        setShowStaffModal(true);
                      }}
                      className="text-[#142B4A] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    {u.status === "ACTIVE" && (
                      <button type="button" onClick={() => setDisableTarget(u)} className="text-red-600 font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer">
                        <Ban className="h-3.5 w-3.5" /> Disable
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map((r) => (
            <div key={r.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-base text-[#142B4A]">{r.name}</p>
                  <p className="font-mono text-[10px] text-[#5C6777]">{r.code} • {r._count.adminUsers} staff</p>
                </div>
                <Badge variant={r.code === "SUPER_ADMIN" ? "goldSolid" : "muted"}>
                  {r.rolePermissions.length} perms
                </Badge>
              </div>
              <p className="text-[#5C6777]">{r.description || "Custom role"}</p>
              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={r.code === "SUPER_ADMIN"}
                  onClick={() => openEditRole(r)}
                  className="h-8 px-3 rounded-lg bg-[#F3F5F8] text-[#142B4A] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {r.code === "SUPER_ADMIN" ? "Locked (All)" : "Edit Permissions"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Staff Modal */}
      {showStaffModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={saveStaff} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-2xl font-bold text-[#142B4A]">{editingStaff ? "Edit Employee" : "Add Employee"}</h3>
            <div className="space-y-3">
              <div><Label>Email</Label><Input required type="email" disabled={Boolean(editingStaff)} value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} /></div>
              <div><Label>Full Name</Label><Input required value={staffForm.fullName} onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })} /></div>
              <div><Label>Mobile (optional)</Label><Input value={staffForm.mobileNumber} onChange={(e) => setStaffForm({ ...staffForm, mobileNumber: e.target.value })} /></div>
              <div>
                <Label>Role</Label>
                <Select required value={staffForm.roleId} onChange={(e) => setStaffForm({ ...staffForm, roleId: e.target.value })}>
                  {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </Select>
              </div>
              {editingStaff && (
                <div>
                  <Label>Status</Label>
                  <Select value={staffForm.status} onChange={(e) => setStaffForm({ ...staffForm, status: e.target.value })}>
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                    <option value="DISABLED">DISABLED</option>
                  </Select>
                </div>
              )}
              <div>
                <Label>{editingStaff ? "Reset Password (leave blank to keep)" : "Initial Password (min 10 chars)"}</Label>
                <Input
                  type="password"
                  required={!editingStaff}
                  minLength={10}
                  value={staffForm.password}
                  onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setShowStaffModal(false)} className="h-9 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold cursor-pointer">Save Employee</button>
            </div>
          </form>
        </div>
      )}

      {/* Role Permissions Matrix Modal */}
      {showRoleModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center p-4 overflow-y-auto">
          <form onSubmit={saveRole} className="bg-white rounded-3xl max-w-3xl w-full p-6 space-y-4 my-6 shadow-2xl">
            <h3 className="font-display text-2xl font-bold text-[#142B4A]">{editingRole ? `Edit Permissions — ${editingRole.name}` : "Create Custom Role"}</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {!editingRole && <div><Label>Role Code</Label><Input required placeholder="CONTENT_EDITOR" value={roleForm.code} onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value })} /></div>}
              <div><Label>Role Name</Label><Input required value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} /></div>
              <div className="sm:col-span-2"><Label>Description</Label><Input value={roleForm.description} onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })} /></div>
            </div>

            <div className="max-h-96 overflow-y-auto space-y-3 border border-slate-200 rounded-2xl p-4 bg-[#F3F5F8]/60">
              {Object.entries(permsByModule).map(([mod, list]) => (
                <div key={mod} className="space-y-1.5">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#142B4A]">{mod}</p>
                  <div className="flex flex-wrap gap-2">
                    {list.map((p) => {
                      const checked = roleForm.permissionIds.includes(p.id);
                      return (
                        <label key={p.id} className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${checked ? "bg-[#142B4A] text-white border-[#142B4A]" : "bg-white border-slate-200 text-[#142B4A]"}`}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setRoleForm((f) => ({
                                ...f,
                                permissionIds: f.permissionIds.includes(p.id)
                                  ? f.permissionIds.filter((id) => id !== p.id)
                                  : [...f.permissionIds, p.id],
                              }))
                            }
                            className="sr-only"
                          />
                          {p.code.split(".")[1] || p.code}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setShowRoleModal(false)} className="h-9 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold cursor-pointer">Save Permissions ({roleForm.permissionIds.length})</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(disableTarget)}
        title="Disable Staff Account?"
        message={`Soft-disable "${disableTarget?.email}" and immediately revoke all active admin sessions? Audit history will be preserved.`}
        confirmLabel="Disable Account"
        onConfirm={confirmDisable}
        onCancel={() => setDisableTarget(null)}
      />
    </div>
  );
}

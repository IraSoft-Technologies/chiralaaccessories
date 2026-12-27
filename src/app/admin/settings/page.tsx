"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Settings, Save, Download, RefreshCw, MailCheck, ShieldCheck } from "lucide-react";
import { formatISTDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Textarea } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";
import { BUSINESS_INFO_UPDATED_EVENT } from "@/components/storefront/developer-credit";

interface SettingsSectionDTO {
  key: string;
  label: string;
  description: string;
  value: Record<string, unknown>;
  updatedAt: string | null;
}

interface TemplateRow {
  id: string;
  eventCode: string;
  channel: "WHATSAPP" | "SMS" | "EMAIL" | "IN_APP";
  language: string;
  subject: string | null;
  body: string;
  externalName: string | null;
  isActive: boolean;
}

function humanizeKey(k: string): string {
  if (k === "developerWebsiteUrl") return "Developer Website Link";
  return k
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .replace(/^./, (s) => s.toUpperCase());
}

export default function AdminSettingsPage() {
  const { notify } = useAppContext();
  const [sections, setSections] = useState<SettingsSectionDTO[]>([]);
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [integrations, setIntegrations] = useState<Record<string, unknown>>({});
  const [activeKey, setActiveKey] = useState("general_settings");
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [tickBusy, setTickBusy] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<TemplateRow | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/v1/admin/settings", { cache: "no-store" });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Could not load settings", "error");
      return;
    }
    const list: SettingsSectionDTO[] = json.data?.sections ?? [];
    setSections(list);
    setTemplates(json.data?.templates ?? []);
    setIntegrations(json.data?.integrationsStatus ?? {});
    const current = list.find((s) => s.key === activeKey) ?? list[0];
    if (current) {
      setActiveKey(current.key);
      setDraft({ ...current.value });
    }
  }, [activeKey, notify]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectSection = (s: SettingsSectionDTO) => {
    setActiveKey(s.key);
    setDraft({ ...s.value });
  };

  const activeSection = sections.find((s) => s.key === activeKey);

  const saveCurrentSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSection) return;
    setSaving(true);
    try {
      const res = await fetch("/api/v1/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: activeSection.key, value: draft }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Validation failed while saving settings", "error");
        return;
      }
      notify(`Saved "${activeSection.label}"`, "success");
      setSections((prev) =>
        prev.map((s) =>
          s.key === activeSection.key
            ? { ...s, value: json.data.setting.value, updatedAt: json.data.setting.updatedAt }
            : s
        )
      );
      if (activeSection.key === "business_info") {
        window.dispatchEvent(new Event(BUSINESS_INFO_UPDATED_EVENT));
      }
    } finally {
      setSaving(false);
    }
  };

  const saveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate) return;
    const res = await fetch("/api/v1/admin/settings/templates", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingTemplate),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error?.message || "Could not save template", "error");
      return;
    }
    notify(`Template ${editingTemplate.eventCode} saved`, "success");
    setEditingTemplate(null);
    load();
  };

  const runMaintenanceJob = async () => {
    setTickBusy(true);
    try {
      const res = await fetch("/api/v1/admin/jobs/tick", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Job trigger failed", "error");
        return;
      }
      notify("Maintenance jobs executed cleanly!", "success");
    } finally {
      setTickBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#142B4A] flex items-center gap-2">
          <Settings className="h-5 w-5 text-[#D6AD62]" /> Store Configuration &amp; Settings
        </h2>
        <p className="text-xs text-[#5C6777]">
          All 18 configuration sections persisted directly to PostgreSQL with validation &amp; audit logging.
        </p>
      </div>

      {/* Live Environment Adapter Status */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-wrap items-center gap-2 text-[11px]">
        <span className="font-bold text-[#142B4A] mr-1 inline-flex items-center gap-1">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Env Status:
        </span>
        <Badge variant={integrations.smtpConfigured ? "success" : "warning"}>
          Email: {String(integrations.emailProvider || "mock")}
        </Badge>
        <Badge variant={integrations.cloudinaryConfigured ? "success" : "warning"}>
          Storage: {String(integrations.storageProvider || "local")}
        </Badge>
        <Badge variant={integrations.razorpayConfigured ? "success" : "muted"}>
          Payments: {String(integrations.paymentProvider || "mock")}
        </Badge>
        <Badge variant={integrations.whatsappConfigured ? "success" : "muted"}>
          WhatsApp: {String(integrations.whatsappProvider || "mock")}
        </Badge>
        <Badge variant="muted">SMS: {String(integrations.smsProvider || "mock")}</Badge>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation (18 sections) */}
        <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-3 space-y-0.5 max-h-[680px] overflow-y-auto">
          {sections.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => selectSection(s)}
              className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                s.key === activeKey
                  ? "bg-[#142B4A] text-white"
                  : "text-[#142B4A] hover:bg-[#F3F5F8]"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Active Section Editor */}
        <div className="lg:col-span-8 space-y-5">
          {activeSection && (
            <form onSubmit={saveCurrentSection} className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#142B4A]">{activeSection.label}</h3>
                  <p className="text-xs text-[#5C6777]">{activeSection.description}</p>
                </div>
                {activeSection.updatedAt && (
                  <span className="text-[10px] text-[#5C6777]">
                    Last saved: {formatISTDateTime(activeSection.updatedAt)}
                  </span>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {Object.entries(draft).map(([field, val]) => {
                  if (typeof val === "boolean") {
                    const lockedFalse = field === "autoResubscribeAllowed";
                    return (
                      <label
                        key={field}
                        className="flex items-center gap-2.5 rounded-xl bg-[#F3F5F8] px-3.5 py-3 text-xs font-semibold text-[#142B4A] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={val}
                          disabled={lockedFalse}
                          onChange={(e) => setDraft((d) => ({ ...d, [field]: e.target.checked }))}
                          className="accent-[#142B4A]"
                        />
                        <span>
                          {humanizeKey(field)}
                          {lockedFalse && <span className="block text-[10px] text-[#5C6777] font-normal">Locked off for consent compliance</span>}
                        </span>
                      </label>
                    );
                  }
                  if (typeof val === "number") {
                    return (
                      <div key={field}>
                        <Label>{humanizeKey(field)}</Label>
                        <Input
                          type="number"
                          step="any"
                          value={String(val)}
                          onChange={(e) => setDraft((d) => ({ ...d, [field]: Number(e.target.value) }))}
                        />
                      </div>
                    );
                  }
                  const strVal = String(val ?? "");
                  const isLong = strVal.length > 80 || field.toLowerCase().includes("summary") || field.toLowerCase().includes("terms") || field.toLowerCase().includes("message");
                  return (
                    <div key={field} className={isLong ? "sm:col-span-2" : ""}>
                      <Label>{humanizeKey(field)}</Label>
                      {isLong ? (
                        <Textarea
                          value={strVal}
                          onChange={(e) => setDraft((d) => ({ ...d, [field]: e.target.value }))}
                        />
                      ) : (
                        <Input
                          type={field === "developerWebsiteUrl" ? "url" : "text"}
                          placeholder={
                            field === "developerWebsiteUrl"
                              ? "https://your-developer-website.com"
                              : undefined
                          }
                          value={strVal}
                          onChange={(e) => setDraft((d) => ({ ...d, [field]: e.target.value }))}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end pt-3 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 px-6 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-2 hover:bg-[#1E3E69] cursor-pointer disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {saving ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </form>
          )}

          {/* Extra Panel: Templates inside Section 7 */}
          {activeKey === "smtp_email_settings" && (
            <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
              <h4 className="font-bold text-sm text-[#142B4A] flex items-center gap-1.5">
                <MailCheck className="h-4 w-4 text-[#B58B3F]" /> Notification &amp; Email Templates ({templates.length})
              </h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl text-xs">
                {templates.map((t) => (
                  <div key={t.id} className="p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#142B4A]">{t.eventCode} <Badge variant="muted">{t.channel}</Badge></p>
                      <p className="text-[#5C6777] truncate">{t.body}</p>
                    </div>
                    <button type="button" onClick={() => setEditingTemplate(t)} className="h-8 px-3 rounded-lg bg-[#F3F5F8] font-bold text-[#142B4A] cursor-pointer">
                      Edit Template
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Extra Panel: Backup Export & Maintenance Trigger inside Section 18 */}
          {activeKey === "backup_maintenance_settings" && (
            <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs space-y-1">
                <p className="font-bold text-sm text-[#142B4A]">Configuration Backup &amp; Maintenance</p>
                <p className="text-[#5C6777]">Export safe JSON config snapshot (no passwords or PII) or run scheduled jobs now.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="/api/v1/admin/settings/backup"
                  className="h-10 px-4 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Download className="h-4 w-4" /> Export Config Backup
                </a>
                <button
                  type="button"
                  disabled={tickBusy}
                  onClick={runMaintenanceJob}
                  className="h-10 px-4 rounded-xl bg-[#D6AD62] text-[#142B4A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`h-4 w-4 ${tickBusy ? "animate-spin" : ""}`} />
                  Run Jobs Now
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Template Edit Modal */}
      {editingTemplate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={saveTemplate} className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-xl font-bold text-[#142B4A]">Edit Template: {editingTemplate.eventCode}</h3>
            <div><Label>Subject (for Email)</Label><Input value={editingTemplate.subject || ""} onChange={(e) => setEditingTemplate({ ...editingTemplate, subject: e.target.value })} /></div>
            <div><Label>External Template Name (Meta/DLT)</Label><Input value={editingTemplate.externalName || ""} onChange={(e) => setEditingTemplate({ ...editingTemplate, externalName: e.target.value })} /></div>
            <div><Label>Body</Label><Textarea required rows={5} value={editingTemplate.body} onChange={(e) => setEditingTemplate({ ...editingTemplate, body: e.target.value })} /></div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input type="checkbox" checked={editingTemplate.isActive} onChange={(e) => setEditingTemplate({ ...editingTemplate, isActive: e.target.checked })} className="accent-[#142B4A]" /> Active
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setEditingTemplate(null)} className="h-9 px-4 rounded-xl text-xs font-semibold text-[#5C6777] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-5 rounded-xl bg-[#142B4A] text-white text-xs font-bold cursor-pointer">Save Template</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

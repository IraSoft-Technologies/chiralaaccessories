"use client";

import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  IndianRupee,
  ShoppingCart,
  Package,
  AlertTriangle,
  Users,
  Crown,
  MessageCircle,
  CreditCard,
  RefreshCw,
} from "lucide-react";
import { formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useAppContext } from "@/components/providers/app-providers";

interface DashboardData {
  kpis: {
    totalRevenue: number;
    todaySales: number;
    todayOrders: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    totalProducts: number;
    lowStockCount: number;
    outOfStockCount: number;
    registeredCustomers: number;
    activeMemberships: number;
    expiredMemberships: number;
    membershipRevenue: number;
    whatsappEnquiriesNew: number;
    pendingManualPayments: number;
  };
  salesTrend: { date: string; sales: number; orders: number }[];
  flashPerformance: {
    id: string;
    name: string;
    totalCap: number;
    totalSold: number;
    totalReserved: number;
    sellThroughPct: number;
  }[];
  lowStockAlerts: {
    productId: string;
    productCode: string;
    name: string;
    available: number;
    reorderLevel: number;
  }[];
}

export default function AdminDashboardPage() {
  const { notify } = useAppContext();
  const [data, setData] = useState<DashboardData | null>(null);
  const [runningJobs, setRunningJobs] = useState(false);

  const load = () => {
    fetch("/api/v1/admin/dashboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setData(j.data ?? null))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const triggerJobs = async () => {
    setRunningJobs(true);
    try {
      const res = await fetch("/api/v1/admin/jobs/tick", { method: "POST" });
      const json = await res.json();
      if (res.ok) {
        const s = json.data.summary;
        notify(
          `Jobs complete: ${s.activatedFlashSales} activated, ${s.expiredReservations} reservations released, ${s.expiredMemberships} memberships expired.`,
          "success"
        );
        load();
      } else {
        notify(json.error?.message || "Job execution failed", "error");
      }
    } finally {
      setRunningJobs(false);
    }
  };

  if (!data) {
    return (
      <div className="p-10 text-center text-sm text-[#5C6777]">
        Loading live analytics from PostgreSQL…
      </div>
    );
  }

  const k = data.kpis;
  const cards = [
    { label: "Total Revenue", value: formatINR(k.totalRevenue), sub: `Today: ${formatINR(k.todaySales)} (${k.todayOrders} orders)`, icon: IndianRupee },
    { label: "Total Orders", value: k.totalOrders, sub: `${k.pendingOrders} pending • ${k.completedOrders} delivered`, icon: ShoppingCart },
    { label: "Active Products", value: k.totalProducts, sub: `${k.lowStockCount} low • ${k.outOfStockCount} out of stock`, icon: Package },
    { label: "Registered Customers", value: k.registeredCustomers, sub: `${k.activeMemberships} active members`, icon: Users },
    { label: "Membership Revenue", value: formatINR(k.membershipRevenue), sub: `${k.expiredMemberships} expired memberships`, icon: Crown },
    { label: "Manual Payments Pending", value: k.pendingManualPayments, sub: "Awaiting UPI verification", icon: CreditCard },
    { label: "New WhatsApp Enquiries", value: k.whatsappEnquiriesNew, sub: "Ready to convert to orders", icon: MessageCircle },
    { label: "Low-Stock Alerts", value: k.lowStockCount + k.outOfStockCount, sub: "Action recommended", icon: AlertTriangle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B4A]">
            Business Overview
          </h2>
          <p className="text-xs text-[#5C6777]">
            Unified real-time telemetry across Website, WhatsApp &amp; Admin orders.
          </p>
        </div>
        <button
          type="button"
          disabled={runningJobs}
          onClick={triggerJobs}
          className="h-9 px-4 rounded-xl bg-[#142B4A] text-white text-xs font-bold hover:bg-[#1E3E69] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${runningJobs ? "animate-spin" : ""}`} />
          Run Maintenance Jobs
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div
            key={c.label}
            className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#5C6777]">{c.label}</span>
              <div className="h-8 w-8 rounded-lg bg-[#F3F5F8] text-[#142B4A] flex items-center justify-center">
                <c.icon className="h-4 w-4 text-[#B58B3F]" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-[#142B4A]">{c.value}</p>
            <p className="text-[11px] text-[#5C6777]">{c.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* 7-Day Sales Trend Chart */}
        <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200/80 p-6">
          <h3 className="font-bold text-sm text-[#142B4A] mb-4">
            7-Day Sales Trend (INR)
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.salesTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E9EF" />
                <XAxis dataKey="date" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip formatter={(val: number) => formatINR(val)} />
                <Bar dataKey="sales" fill="#142B4A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Low Stock & Flash Perf */}
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-3">
            <h3 className="font-bold text-sm text-[#142B4A]">Flash Sale Performance</h3>
            {data.flashPerformance.length === 0 ? (
              <p className="text-xs text-[#5C6777]">No active campaigns.</p>
            ) : (
              data.flashPerformance.map((fp) => (
                <div key={fp.id} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-[#142B4A]">{fp.name}</span>
                    <span className="text-[#B58B3F]">{fp.sellThroughPct}% sold</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F3F5F8] overflow-hidden">
                    <div
                      className="h-full bg-[#D6AD62]"
                      style={{ width: `${Math.min(100, fp.sellThroughPct)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#5C6777]">
                    {fp.totalSold} sold • {fp.totalReserved} reserved / {fp.totalCap} cap
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 space-y-3">
            <h3 className="font-bold text-sm text-[#142B4A]">Low-Stock Alerts</h3>
            {data.lowStockAlerts.length === 0 ? (
              <p className="text-xs text-emerald-700">All SKUs healthy above reorder level.</p>
            ) : (
              data.lowStockAlerts.map((a) => (
                <div key={a.productId} className="flex items-center justify-between text-xs">
                  <div className="min-w-0 pr-2">
                    <p className="font-semibold text-[#142B4A] truncate">{a.name}</p>
                    <p className="font-mono text-[10px] text-[#5C6777]">{a.productCode}</p>
                  </div>
                  <Badge variant={a.available === 0 ? "danger" : "warning"}>
                    {a.available} left
                  </Badge>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

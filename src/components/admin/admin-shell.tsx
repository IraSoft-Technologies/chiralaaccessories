"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Boxes,
  Zap,
  ShoppingCart,
  Users,
  Crown,
  CreditCard,
  Truck,
  Tag,
  MessageCircle,
  Bell,
  BarChart3,
  Shield,
  Settings,
  ScrollText,
  LogOut,
  ExternalLink,
  Menu,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/storefront/brand-logo";
import { DeveloperCredit } from "@/components/storefront/developer-credit";

export interface AdminIdentity {
  id: string;
  email: string;
  fullName: string;
  roleCode: string;
  roleName: string;
  permissions: string[];
}

interface AdminAuthContextValue {
  admin: AdminIdentity | null;
  hasPermission: (...codes: string[]) => boolean;
}

const AdminAuthContext = createContext<AdminAuthContextValue>({
  admin: null,
  hasPermission: () => false,
});

export function useAdminAuth() {
  return useContext(AdminAuthContext);
}

const NAV_ITEMS: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  anyPerms?: string[];
}[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, anyPerms: ["dashboard.view"] },
  { href: "/admin/products", label: "Products", icon: Package, anyPerms: ["products.view", "products.manage"] },
  { href: "/admin/categories", label: "Categories", icon: FolderTree, anyPerms: ["categories.view", "categories.manage", "products.view"] },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes, anyPerms: ["inventory.view", "inventory.manage"] },
  { href: "/admin/flash-sales", label: "Flash Sales", icon: Zap, anyPerms: ["flash_sales.manage", "flash_sales.publish"] },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCart, anyPerms: ["orders.view", "orders.manage"] },
  { href: "/admin/customers", label: "Customers", icon: Users, anyPerms: ["customers.view", "customers.manage", "customers.edit"] },
  { href: "/admin/memberships", label: "Memberships", icon: Crown, anyPerms: ["memberships.manage"] },
  { href: "/admin/payments", label: "Payments", icon: CreditCard, anyPerms: ["payments.view", "payments.verify"] },
  { href: "/admin/delivery", label: "Delivery & Couriers", icon: Truck, anyPerms: ["delivery.view", "delivery.manage"] },
  { href: "/admin/promotions", label: "Coupons & Banners", icon: Tag, anyPerms: ["promotions.view", "promotions.manage", "coupons.view"] },
  { href: "/admin/whatsapp", label: "WhatsApp", icon: MessageCircle, anyPerms: ["whatsapp.manage"] },
  { href: "/admin/notifications", label: "Notifications", icon: Bell, anyPerms: ["notifications.manage"] },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, anyPerms: ["reports.view", "reports.export"] },
  { href: "/admin/users", label: "Staff & Roles", icon: Shield, anyPerms: ["admin_users.manage", "roles.manage"] },
  { href: "/admin/settings", label: "Settings", icon: Settings, anyPerms: ["settings.view", "settings.manage", "settings.edit"] },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: ScrollText, anyPerms: ["audit_logs.view"] },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminIdentity | null>(null);
  const [checked, setChecked] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isLoginRoute = pathname === "/admin/login";

  useEffect(() => {
    if (isLoginRoute) {
      setChecked(true);
      return;
    }
    fetch("/api/v1/admin/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j.data?.admin) {
          setAdmin(j.data.admin);
        } else {
          router.replace("/admin/login");
        }
      })
      .catch(() => {
        router.replace("/admin/login");
      })
      .finally(() => setChecked(true));
  }, [isLoginRoute, router]);

  if (isLoginRoute) {
    return <>{children}</>;
  }

  if (!checked || !admin) {
    return (
      <div className="min-h-screen bg-[#F3F5F8] flex items-center justify-center text-sm text-[#5C6777]">
        Verifying administrator session…
      </div>
    );
  }

  const hasPermission = (...codes: string[]) => {
    if (admin.roleCode === "SUPER_ADMIN") return true;
    if (codes.length === 0) return true;
    return codes.some((c) => admin.permissions.includes(c));
  };

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.anyPerms || hasPermission(...item.anyPerms)
  );

  const logout = async () => {
    await fetch("/api/v1/admin/auth/logout", { method: "POST" });
    router.push("/admin/login");
  };

  return (
    <AdminAuthContext.Provider value={{ admin, hasPermission }}>
      <div className="min-h-screen bg-[#F3F5F8] flex">
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/40 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside
          className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-[#142B4A] text-white flex flex-col transition-transform duration-200 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          }`}
        >
          <div className="h-16 px-5 border-b border-white/10 flex items-center justify-between">
            <BrandLogo variant="light" size="sm" />
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-slate-300 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
            {visibleNav.map((item) => {
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[#D6AD62] text-[#142B4A]"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="p-3 border-t border-white/10 space-y-2">
            <div className="rounded-xl bg-white/5 px-3 py-2 text-xs">
              <p className="font-bold text-white truncate">{admin.fullName}</p>
              <p className="text-[#D6AD62] text-[11px] truncate">{admin.roleName}</p>
            </div>
            <div className="flex gap-1.5">
              <Link
                href="/"
                target="_blank"
                className="flex-1 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center justify-center gap-1"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Store
              </Link>
              <button
                type="button"
                onClick={logout}
                className="flex-1 h-8 rounded-lg bg-red-500/20 hover:bg-red-500/35 text-red-100 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            </div>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg text-[#142B4A] hover:bg-[#F3F5F8]"
              >
                <Menu className="h-5 w-5" />
              </button>
              <h1 className="text-sm font-bold text-[#142B4A]">
                Chirala Accessories Admin Console
              </h1>
            </div>
            <span className="hidden sm:inline text-xs text-[#5C6777]">
              Built by{" "}
              <DeveloperCredit className="font-bold text-[#142B4A] hover:text-[#B58B3F]" />
            </span>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </AdminAuthContext.Provider>
  );
}

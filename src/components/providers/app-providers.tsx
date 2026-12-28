"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export interface CustomerContextUser {
  id: string;
  customerCode: string;
  fullName: string;
  mobileNumber: string | null;
  email: string | null;
  activeMembership: {
    id: string;
    membershipNumber: string;
    planName: string;
    endDate: string | null;
  } | null;
}

interface ToastItem {
  id: string;
  message: string;
  type: "success" | "error" | "info";
}

interface AppContextValue {
  customer: CustomerContextUser | null;
  cartCount: number;
  refreshAuth: () => Promise<void>;
  refreshCartCount: () => Promise<void>;
  notify: (message: string, type?: ToastItem["type"]) => void;
}

const AppContext = createContext<AppContextValue>({
  customer: null,
  cartCount: 0,
  refreshAuth: async () => {},
  refreshCartCount: async () => {},
  notify: () => {},
});

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [customer, setCustomer] = useState<CustomerContextUser | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, type: ToastItem["type"] = "info") => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/auth/me", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setCustomer(json.data?.customer ?? null);
      }
    } catch {
      // ignore network/DB offline during initial preview render
    }
  }, []);

  const refreshCartCount = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/cart?summary=1", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setCartCount(Number(json.data?.itemCount ?? 0));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshAuth();
    refreshCartCount();
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, [refreshAuth, refreshCartCount]);

  return (
    <AppContext.Provider
      value={{ customer, cartCount, refreshAuth, refreshCartCount, notify }}
    >
      {children}
      {/* Toast Notifications */}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`rounded-xl px-4 py-3 text-sm font-medium shadow-lg border backdrop-blur-sm transition-all ${
              t.type === "success"
                ? "bg-[#142B4A] text-white border-[#D6AD62]/50"
                : t.type === "error"
                  ? "bg-red-600 text-white border-red-400"
                  : "bg-white text-[#202936] border-slate-200"
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useAppContext() {
  return useContext(AppContext);
}

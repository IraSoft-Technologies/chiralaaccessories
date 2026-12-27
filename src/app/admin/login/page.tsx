"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/storefront/brand-logo";
import { Input, Label } from "@/components/ui/input";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/v1/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message || "Sign in failed.");
        return;
      }
      router.push("/admin");
    } catch {
      setError("Unable to connect to authentication API.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#142B4A] flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full rounded-3xl bg-white p-8 shadow-2xl space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <BrandLogo size="lg" />
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F5F8] px-3 py-1 text-xs font-semibold text-[#142B4A]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#B58B3F]" />
            Protected Admin Portal
          </div>
          <p className="text-xs text-[#5C6777]">
            Role-based access control • Requires connected PostgreSQL database &amp; seeded Super Admin
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <Label>Admin Email</Label>
            <Input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@srichiralaaccessories.in"
            />
          </div>
          <div>
            <Label>Password</Label>
            <Input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter administrator password"
            />
          </div>
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full h-11 rounded-xl bg-[#142B4A] text-white font-bold text-sm hover:bg-[#1E3E69] disabled:opacity-50 cursor-pointer"
          >
            {busy ? "Signing In…" : "Sign In to Admin Dashboard"}
          </button>
        </form>

        <div className="text-center">
          <Link
            href="/"
            className="text-xs font-semibold text-[#5C6777] hover:text-[#142B4A] inline-flex items-center gap-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}

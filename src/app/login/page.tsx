"use client";

import React, { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, ShieldCheck, ArrowRight } from "lucide-react";
import { StoreHeader } from "@/components/storefront/store-header";
import { StoreFooter } from "@/components/storefront/store-footer";
import { Input, Label } from "@/components/ui/input";
import { useAppContext } from "@/components/providers/app-providers";

function LoginFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = params.get("next") || "/account";
  const { refreshAuth, refreshCartCount, notify } = useAppContext();

  const [step, setStep] = useState<"EMAIL" | "OTP">("EMAIL");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [devHint, setDevHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const sendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await fetch("/api/v1/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail, purpose: "LOGIN" }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "Could not send OTP.", "error");
        return;
      }
      setEmail(normalizedEmail);
      setDevHint(json.data?.devOtpHint || null);
      setStep("OTP");
      notify("OTP sent to your email address.", "success");
    } catch {
      notify("Unable to reach authentication server.", "error");
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp,
          fullName: fullName.trim() || undefined,
          mobileNumber: mobile.trim() || undefined,
          marketingOptIn,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error?.message || "OTP verification failed.", "error");
        return;
      }
      await refreshAuth();
      await refreshCartCount();
      notify("Welcome to Chirala Accessories!", "success");
      router.push(nextPath);
    } catch {
      notify("Verification failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md w-full mx-auto rounded-3xl bg-white border border-slate-200 p-8 shadow-sm space-y-6">
      <div className="text-center space-y-2">
        <div className="h-12 w-12 rounded-2xl bg-[#142B4A] text-[#D6AD62] flex items-center justify-center mx-auto">
          <Mail className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-bold text-[#142B4A]">
          Customer Sign In / Register
        </h1>
        <p className="text-xs text-[#5C6777]">
          Quick, secure Gmail / email OTP verification — no password needed.
        </p>
      </div>

      {step === "EMAIL" ? (
        <form onSubmit={sendOtp} className="space-y-4">
          <div>
            <Label>Gmail / Email Address</Label>
            <Input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. name@gmail.com"
            />
          </div>
          <div>
            <Label>Full Name (for new accounts)</Label>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
            />
          </div>
          <div>
            <Label>WhatsApp / Mobile Number (optional)</Label>
            <Input
              type="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="e.g. 9876543210 (optional)"
            />
          </div>
          <label className="flex items-start gap-2 text-xs text-[#5C6777] cursor-pointer">
            <input
              type="checkbox"
              checked={marketingOptIn}
              onChange={(e) => setMarketingOptIn(e.target.checked)}
              className="mt-0.5 accent-[#142B4A]"
            />
            <span>Receive optional flash sale alerts &amp; new arrival updates.</span>
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full h-11 rounded-xl bg-[#142B4A] text-white font-bold text-sm hover:bg-[#1E3E69] inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {busy ? "Sending OTP…" : "Send 6-Digit Email OTP"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      ) : (
        <form onSubmit={verifyOtp} className="space-y-4">
          {devHint && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
              <strong>Development Mock Email:</strong> Your OTP is{" "}
              <span className="font-mono font-bold">{devHint}</span> (disabled in production).
            </div>
          )}
          <div>
            <Label>Enter 6-Digit OTP sent to {email}</Label>
            <Input
              required
              maxLength={6}
              inputMode="numeric"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="123456"
              className="text-center text-lg font-mono tracking-[0.35em]"
            />
            <p className="text-[11px] text-[#5C6777] mt-1.5">
              Please check your Inbox and Spam/Promotions folder.
            </p>
          </div>
          <button
            type="submit"
            disabled={busy || otp.length !== 6}
            className="w-full h-11 rounded-xl bg-[#D6AD62] text-[#142B4A] font-bold text-sm hover:bg-[#E8CA8C] disabled:opacity-50 cursor-pointer"
          >
            {busy ? "Verifying…" : "Verify & Continue"}
          </button>
          <button
            type="button"
            onClick={() => setStep("EMAIL")}
            className="w-full text-xs font-semibold text-[#5C6777] hover:text-[#142B4A] cursor-pointer"
          >
            Change email address
          </button>
        </form>
      )}

      <p className="text-[11px] text-center text-[#5C6777] flex items-center justify-center gap-1.5">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
        OTPs expire in 5 minutes and are stored hashed on the server.
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F3F5F8]">
      <StoreHeader />
      <main className="flex-1 flex items-center justify-center px-4 py-12 sm:py-16">
        <Suspense fallback={<div className="text-sm text-[#5C6777]">Loading…</div>}>
          <LoginFormInner />
        </Suspense>
      </main>
      <StoreFooter />
    </div>
  );
}

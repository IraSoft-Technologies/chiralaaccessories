"use client";

import React, { useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(true);
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    setMessage("");
    try {
      const res = await fetch("/api/v1/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, consentGiven: consent }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatus("error");
        setMessage(json.error?.message || "Could not subscribe right now.");
        return;
      }
      setStatus("done");
      setEmail("");
      setMessage("Subscribed! You will receive new arrivals and flash drop alerts.");
    } catch {
      setStatus("error");
      setMessage("Unable to connect right now.");
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email address"
          className="h-11 flex-1 rounded-xl bg-white/10 border border-white/20 px-4 text-sm text-white placeholder:text-slate-300 focus:outline-none focus:border-[#D6AD62] focus:bg-white/15"
        />
        <button
          type="submit"
          disabled={status === "loading"}
          className="h-11 px-5 rounded-xl bg-[#D6AD62] text-[#142B4A] font-semibold text-sm hover:bg-[#E8CA8C] inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
        >
          {status === "loading" ? "Subscribing…" : "Subscribe"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
      <label className="flex items-start gap-2 text-xs text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 accent-[#D6AD62]"
        />
        <span>I agree to receive promotional updates and flash sale alerts from Chirala Accessories.</span>
      </label>
      {status === "done" && (
        <p className="text-xs text-emerald-300 flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4" /> {message}
        </p>
      )}
      {status === "error" && (
        <p className="text-xs text-amber-300">{message}</p>
      )}
    </form>
  );
}

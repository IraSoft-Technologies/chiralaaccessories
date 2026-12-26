"use client";

import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";

export function CountdownTimer({ endAt }: { endAt: string }) {
  const [remaining, setRemaining] = useState<{ h: string; m: string; s: string } | null>(null);

  useEffect(() => {
    const target = new Date(endAt).getTime();
    const tick = () => {
      const diff = Math.max(0, target - Date.now());
      const hrs = Math.floor(diff / 3_600_000);
      const mins = Math.floor((diff % 3_600_000) / 60_000);
      const secs = Math.floor((diff % 60_000) / 1000);
      setRemaining({
        h: String(hrs).padStart(2, "0"),
        m: String(mins).padStart(2, "0"),
        s: String(secs).padStart(2, "0"),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endAt]);

  if (!remaining) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
        <Clock className="h-3.5 w-3.5 text-[#D6AD62]" />
        --:--:--
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-sm font-bold">
      <Clock className="h-4 w-4 text-[#D6AD62] mr-0.5" />
      <span className="rounded-lg bg-white text-[#142B4A] px-2 py-1 shadow-xs">{remaining.h}h</span>
      <span className="text-[#D6AD62]">:</span>
      <span className="rounded-lg bg-white text-[#142B4A] px-2 py-1 shadow-xs">{remaining.m}m</span>
      <span className="text-[#D6AD62]">:</span>
      <span className="rounded-lg bg-white text-[#142B4A] px-2 py-1 shadow-xs">{remaining.s}s</span>
    </div>
  );
}

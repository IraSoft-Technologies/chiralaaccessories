"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";

export default function AdminReportsPage() {
  const [type, setType] = useState<"sales" | "inventory" | "memberships">("sales");
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);

  useEffect(() => {
    fetch(`/api/v1/admin/reports?type=${type}`)
      .then((r) => r.json())
      .then((j) => setRows(j.data?.rows ?? []))
      .catch(() => setRows([]));
  }, [type]);

  const headers = rows[0] ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#142B4A]">
            Reports &amp; CSV Exports
          </h2>
          <p className="text-xs text-[#5C6777]">
            Formula-injection-safe RFC 4180 CSV downloads for accounting &amp; operations.
          </p>
        </div>

        <div className="flex gap-2">
          {(["sales", "inventory", "memberships"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`h-9 px-4 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                type === t
                  ? "bg-[#142B4A] text-white"
                  : "bg-white border border-slate-200 text-[#202936]"
              }`}
            >
              {t}
            </button>
          ))}
          <a
            href={`/api/v1/admin/reports?type=${type}&format=csv`}
            className="h-9 px-4 rounded-xl bg-[#D6AD62] text-[#142B4A] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </a>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        {rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#5C6777]">
            No {type} rows available yet.
          </div>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase">
              <tr>
                {headers.map((h) => (
                  <th key={h} className="px-4 py-3 font-bold whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row, idx) => (
                <tr key={idx}>
                  {headers.map((h) => (
                    <td key={h} className="px-4 py-2.5 whitespace-nowrap">
                      {String(row[h] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

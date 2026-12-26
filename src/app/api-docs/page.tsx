"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download, ArrowLeft } from "lucide-react";
import { StoreHeader } from "@/components/storefront/store-header";
import { StoreFooter } from "@/components/storefront/store-footer";
import { Badge } from "@/components/ui/badge";

interface OpenApiSpec {
  info: { title: string; version: string; description: string };
  servers: { url: string }[];
  paths: Record<string, Record<string, { tags?: string[]; summary?: string }>>;
}

export default function ApiDocsPage() {
  const [spec, setSpec] = useState<OpenApiSpec | null>(null);

  useEffect(() => {
    fetch("/api/v1/openapi.json")
      .then((r) => r.json())
      .then(setSpec)
      .catch(() => {});
  }, []);

  const methodColor = (method: string) => {
    const m = method.toUpperCase();
    if (m === "GET") return "bg-emerald-100 text-emerald-800";
    if (m === "POST") return "bg-blue-100 text-blue-800";
    if (m === "PATCH") return "bg-amber-100 text-amber-800";
    return "bg-red-100 text-red-800";
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F5F8]">
      <StoreHeader />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/" className="text-xs font-semibold text-[#5C6777] hover:text-[#142B4A] inline-flex items-center gap-1 mb-2">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Storefront
            </Link>
            <h1 className="font-display text-3xl font-bold text-[#142B4A]">
              {spec?.info.title || "API Documentation"}
            </h1>
            <p className="text-sm text-[#5C6777] mt-1 max-w-2xl">
              {spec?.info.description || "Loading OpenAPI 3.1 specification…"}
            </p>
          </div>
          <a
            href="/api/v1/openapi.json"
            target="_blank"
            rel="noopener noreferrer"
            className="h-10 px-4 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-2"
          >
            <Download className="h-4 w-4" /> OpenAPI 3.1 JSON
          </a>
        </div>

        {spec && (
          <div className="space-y-3">
            <div className="rounded-xl bg-white border border-slate-200 px-4 py-3 text-xs font-mono text-[#142B4A]">
              Base URL: <strong>{spec.servers[0]?.url}</strong> • Version{" "}
              <Badge variant="gold">{spec.info.version}</Badge>
            </div>

            {Object.entries(spec.paths).map(([path, methods]) => (
              <div
                key={path}
                className="rounded-2xl bg-white border border-slate-200 overflow-hidden"
              >
                {Object.entries(methods).map(([method, op]) => (
                  <div
                    key={method}
                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b last:border-b-0 border-slate-100"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold uppercase w-16 text-center shrink-0 ${methodColor(
                          method
                        )}`}
                      >
                        {method}
                      </span>
                      <code className="text-sm font-semibold text-[#142B4A] break-all">
                        {path}
                      </code>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#5C6777]">
                      <span>{op.summary}</span>
                      {op.tags?.[0] && <Badge variant="muted">{op.tags[0]}</Badge>}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </main>
      <StoreFooter />
    </div>
  );
}

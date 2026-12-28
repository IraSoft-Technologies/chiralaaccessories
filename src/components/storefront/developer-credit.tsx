"use client";

import React, { useEffect, useState } from "react";
import { normalizeSafeHttpUrl } from "@/lib/settings";

export const BUSINESS_INFO_UPDATED_EVENT = "chirala:business-info-updated";

interface DeveloperInfo {
  developer: string;
  developerWebsiteUrl: string;
}

const DEFAULT_INFO: DeveloperInfo = {
  developer: "IraSoft Technologies",
  developerWebsiteUrl: "",
};

let cachedInfo: DeveloperInfo | null = null;
let inflightRequest: Promise<DeveloperInfo> | null = null;

async function fetchDeveloperInfo(force = false): Promise<DeveloperInfo> {
  if (!force && cachedInfo) return cachedInfo;
  if (!force && inflightRequest) return inflightRequest;

  const url = force ? `/api/v1/store-info?_t=${Date.now()}` : "/api/v1/store-info";
  inflightRequest = fetch(url, force ? { cache: "no-store" } : undefined)
    .then(async (res) => {
      if (!res.ok) return cachedInfo ?? DEFAULT_INFO;
      const json = await res.json();
      const info: DeveloperInfo = {
        developer:
          typeof json.data?.developer === "string" && json.data.developer.trim()
            ? json.data.developer.trim()
            : DEFAULT_INFO.developer,
        developerWebsiteUrl: normalizeSafeHttpUrl(json.data?.developerWebsiteUrl),
      };
      cachedInfo = info;
      return info;
    })
    .catch(() => cachedInfo ?? DEFAULT_INFO)
    .finally(() => {
      inflightRequest = null;
    });

  return inflightRequest;
}

export function DeveloperCredit({ className = "" }: { className?: string }) {
  const [info, setInfo] = useState<DeveloperInfo>(DEFAULT_INFO);

  useEffect(() => {
    let active = true;
    fetchDeveloperInfo().then((next) => {
      if (active) setInfo(next);
    });

    const handleRefresh = () => {
      cachedInfo = null;
      fetchDeveloperInfo(true).then((next) => {
        if (active) setInfo(next);
      });
    };

    window.addEventListener(BUSINESS_INFO_UPDATED_EVENT, handleRefresh);
    return () => {
      active = false;
      window.removeEventListener(BUSINESS_INFO_UPDATED_EVENT, handleRefresh);
    };
  }, []);

  if (info.developerWebsiteUrl) {
    return (
      <a
        href={info.developerWebsiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`${className} hover:underline underline-offset-2 transition-colors`}
      >
        {info.developer}
      </a>
    );
  }

  return <span className={className}>{info.developer}</span>;
}

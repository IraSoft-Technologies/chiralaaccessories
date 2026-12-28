import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SITE_SETTING_KEYS } from "@/lib/constants";
import { SETTINGS_SECTION_MAP, normalizeSafeHttpUrl } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const forceFresh = new URL(req.url).searchParams.has("_t");
  const businessDefaults = (SETTINGS_SECTION_MAP.get(SITE_SETTING_KEYS.BUSINESS_INFO)
    ?.defaults ?? {}) as Record<string, unknown>;

  let savedValue: Record<string, unknown> = {};
  try {
    const row = await prisma.siteSetting.findUnique({
      where: { key: SITE_SETTING_KEYS.BUSINESS_INFO },
      select: { value: true },
    });
    if (row?.value && typeof row.value === "object") {
      savedValue = row.value as Record<string, unknown>;
    }
  } catch {
    // Graceful fallback when database is temporarily unreachable
  }

  const merged = { ...businessDefaults, ...savedValue };
  return NextResponse.json(
    {
      success: true,
      data: {
        name:
          typeof merged.name === "string" && merged.name.trim()
            ? merged.name.trim()
            : "Chirala Accessories",
        developer:
          typeof merged.developer === "string" && merged.developer.trim()
            ? merged.developer.trim()
            : "IraSoft Technologies",
        developerWebsiteUrl: normalizeSafeHttpUrl(merged.developerWebsiteUrl),
      },
    },
    {
      headers: {
        "Cache-Control": forceFresh
          ? "no-store"
          : "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}

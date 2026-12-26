import { NextResponse } from "next/server";
import { getEnv } from "./env";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Defense-in-depth CSRF protection via Origin/Referer validation for
 * cookie-authenticated state-changing requests.
 */
export function assertSameOrigin(req: Request): boolean {
  if (SAFE_METHODS.has(req.method.toUpperCase())) return true;
  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");

  if (!origin && !referer) {
    // Allow non-browser server-to-server / webhook / curl calls without Origin;
    // webhooks use HMAC signatures and APIs still require session cookies.
    return true;
  }

  const allowedOrigins = new Set<string>();
  try {
    allowedOrigins.add(new URL(getEnv().NEXT_PUBLIC_APP_URL).origin);
  } catch {
    // ignore invalid configured URL
  }
  if (host) {
    allowedOrigins.add(`https://${host}`);
    allowedOrigins.add(`http://${host}`);
  }

  const source = origin || referer || "";
  try {
    const parsedOrigin = new URL(source).origin;
    return allowedOrigins.has(parsedOrigin);
  } catch {
    return false;
  }
}

export function csrfForbiddenResponse() {
  return NextResponse.json(
    {
      success: false,
      error: {
        code: "CSRF_ORIGIN_MISMATCH",
        message: "Cross-origin state-changing request rejected.",
      },
    },
    { status: 403 }
  );
}

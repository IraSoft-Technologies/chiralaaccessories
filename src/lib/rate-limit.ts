import { RateLimitError } from "./errors";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

// Clean expired entries periodically to prevent unbounded memory growth
if (typeof setInterval !== "undefined") {
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, 60_000);
  if (typeof timer.unref === "function") timer.unref();
}

export interface RateLimitOptions {
  key: string;
  maxRequests: number;
  windowSeconds: number;
}

export function checkRateLimit(opts: RateLimitOptions): {
  allowed: boolean;
  remaining: number;
  resetAt: number;
} {
  const now = Date.now();
  const existing = buckets.get(opts.key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + opts.windowSeconds * 1000;
    buckets.set(opts.key, { count: 1, resetAt });
    return { allowed: true, remaining: opts.maxRequests - 1, resetAt };
  }
  if (existing.count >= opts.maxRequests) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }
  existing.count += 1;
  return {
    allowed: true,
    remaining: opts.maxRequests - existing.count,
    resetAt: existing.resetAt,
  };
}

export function assertRateLimit(opts: RateLimitOptions): void {
  const result = checkRateLimit(opts);
  if (!result.allowed) {
    throw new RateLimitError(
      "Too many requests. Please wait a moment and try again."
    );
  }
}

export function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip") || "unknown";
}

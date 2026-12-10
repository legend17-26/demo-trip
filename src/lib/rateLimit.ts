import { NextRequest } from "next/server";
import { jsonError } from "@/lib/apiResponse";

interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();
const MAX_BUCKETS = 2000;

export interface RateLimitOptions {
  namespace: string;
  maxRequests: number;
  windowMs: number;
  message?: string;
}

function getClientIdentifier(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local-client";
}

function pruneOldBuckets(now: number, maxWindowMs: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets.entries()) {
    const latest = bucket.timestamps[bucket.timestamps.length - 1] ?? 0;
    if (now - latest > maxWindowMs) {
      buckets.delete(key);
    }
    if (buckets.size < MAX_BUCKETS * 0.75) break;
  }
}

/**
 * Lightweight in-memory sliding-window rate limiter for external provider proxy routes.
 * Returns null when allowed, or a standardized HTTP 429 NextResponse when exceeded.
 */
export function checkRateLimit(
  req: NextRequest,
  options: RateLimitOptions
): ReturnType<typeof jsonError> | null {
  const now = Date.now();
  const windowStart = now - options.windowMs;
  const clientKey = `${options.namespace}:${getClientIdentifier(req)}`;

  pruneOldBuckets(now, options.windowMs);

  let bucket = buckets.get(clientKey);
  if (!bucket) {
    bucket = { timestamps: [] };
    buckets.set(clientKey, bucket);
  }

  bucket.timestamps = bucket.timestamps.filter((ts) => ts > windowStart);

  if (bucket.timestamps.length >= options.maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
    return jsonError(
      options.message || "Too many location requests. Please wait a moment and try again.",
      "RATE_LIMITED",
      429,
      { retryAfterSeconds: retryAfterSec },
      { "Retry-After": String(retryAfterSec) }
    );
  }

  bucket.timestamps.push(now);
  return null;
}

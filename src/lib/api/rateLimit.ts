interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const PRUNE_ABOVE = 5000;

function dropExpired(now: number): void {
  for (const [key, bucket] of buckets) {
    if (now > bucket.resetAt) buckets.delete(key);
  }
}

interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Visitors can write anything into X-Forwarded-For unless a trusted reverse proxy
 * overwrites or appends the socket address. Set TRUSTED_PROXY_HOPS=1 (or 2 behind
 * CDN + LB) in production; when 0 (default direct Node server), XFF is ignored so
 * callers cannot rotate spoofed headers to bypass rate limits.
 */
export function clientAddress(request: Request): string {
  const hops = Math.max(0, Math.floor(Number(process.env.TRUSTED_PROXY_HOPS || 0)));
  if (hops === 0) return "direct-socket";
  const forwarded = request.headers.get("x-forwarded-for");
  if (!forwarded) return "local";
  const parts = forwarded
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return "local";
  const idx = Math.max(0, parts.length - hops);
  return parts[idx] || "local";
}

export function checkRateLimit(
  request: Request,
  routeKey: string,
  limit = 30,
  windowMs = 5 * 60 * 1000
): RateLimitResult {
  return consumeRateLimit(`${routeKey}:${clientAddress(request)}`, limit, windowMs);
}

export function hasRecentAttempts(key: string): boolean {
  const bucket = buckets.get(key);
  return bucket !== undefined && Date.now() <= bucket.resetAt;
}

export function clearRateLimit(key: string): void {
  buckets.delete(key);
}

export function consumeRateLimit(
  key: string,
  limit: number,
  windowMs = 5 * 60 * 1000
): RateLimitResult {
  const now = Date.now();
  if (buckets.size > PRUNE_ABOVE) dropExpired(now);

  const existing = buckets.get(key);
  if (!existing || now > existing.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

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
 * Visitors can write anything into this header; only the last entry is added by
 * our own host.
 * ponytail: assumes one proxy in front of the app. Behind a CDN plus a load
 * balancer, count back one more entry or all visitors share a limit.
 */
export function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",").at(-1)?.trim() || "local";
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

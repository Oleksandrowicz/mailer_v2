/**
 * Fixed-window (sliding) rate limiter that is safe in both the Edge middleware
 * runtime and Node — plain JS, no Buffer, no timers.
 */
export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

type Store = Map<string, number[]>;

const store: Store = ((globalThis as { __mailerRateLimit?: Store }).__mailerRateLimit ??= new Map());

const MAX_KEYS = 5000;

function pruneStale(windowStart: number): void {
  for (const [key, hits] of store) {
    const alive = hits.filter((time) => time > windowStart);
    if (alive.length === 0) store.delete(key);
    else store.set(key, alive);
  }
}

/**
 * Records a hit for `key` and reports whether it fits into `limit` per `windowMs`.
 * Timestamps older than the window are discarded, so the window truly slides.
 */
export function checkRateLimit(key: string, limit: number, windowMs = 60_000, now = Date.now()): RateLimitResult {
  const windowStart = now - windowMs;
  const hits = (store.get(key) ?? []).filter((time) => time > windowStart);

  if (hits.length >= limit) {
    const retryAfterMs = hits[0] + windowMs - now;
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
    };
  }

  hits.push(now);
  store.set(key, hits);
  if (store.size > MAX_KEYS) pruneStale(windowStart);

  return { allowed: true, limit, remaining: limit - hits.length, retryAfterSeconds: 0 };
}

/** Test helper. */
export function resetRateLimitStore(): void {
  store.clear();
}

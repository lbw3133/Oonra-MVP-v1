/**
 * In-memory sliding-window rate limiter.
 *
 * Each key (typically an IP address) gets a count within a 1-minute window.
 * Expired entries are lazily evicted on the next check — no background timers.
 *
 * In serverless environments the store resets on cold starts, which is
 * conservatively permissive (never blocks legitimate users).
 */

const WINDOW_MS = 60_000; // 1 minute

interface RateEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateEntry>();

/**
 * Check and increment the rate counter for a key.
 * Returns true if the request is allowed, false if rate-limited.
 */
export function checkRateLimit(key: string, limit: number): boolean {
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }

  entry.count++;
  return entry.count <= limit;
}

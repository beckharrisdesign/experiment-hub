/**
 * Per-IP upload limit (design D5): kept in module scope by the caller, like the
 * Etsy Listing Kit's evaluate route, so it's per warm instance and soft. The
 * OpenAI project budget is the hard ceiling.
 */
export interface RateCheck {
  ok: boolean;
  /** When the oldest counted upload leaves the window (ms since epoch). Set when refused. */
  retryAt?: number;
}

export function createRateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return {
    check(key: string, now: number = Date.now()): RateCheck {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= max) {
        hits.set(key, recent);
        return { ok: false, retryAt: recent[0] + windowMs };
      }
      recent.push(now);
      hits.set(key, recent);
      return { ok: true };
    },
  };
}

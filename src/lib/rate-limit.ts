/**
 * Fixed-window rate limiter keyed by client. In-memory per serverless instance, so
 * the effective global limit scales with the number of warm instances.
 */
export class RateLimiter {
  private readonly hits = new Map<string, { count: number; windowStart: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  /** Returns true if the request is allowed. */
  check(key: string, now: number = Date.now()): boolean {
    const entry = this.hits.get(key);
    if (!entry || now - entry.windowStart >= this.windowMs) {
      this.hits.set(key, { count: 1, windowStart: now });
      this.prune(now);
      return true;
    }
    entry.count++;
    return entry.count <= this.limit;
  }

  private prune(now: number): void {
    if (this.hits.size < 5000) return;
    for (const [k, v] of this.hits) {
      if (now - v.windowStart >= this.windowMs) this.hits.delete(k);
    }
  }
}

const DEFAULT_DAILY_CAP = 1500;

/** Parse the daily cap; empty, non-numeric or non-positive values fall back to the default. */
export function parseDailyCap(value: string | undefined): number {
  const cap = Number.parseInt(value ?? "", 10);
  return Number.isFinite(cap) && cap > 0 ? cap : DEFAULT_DAILY_CAP;
}

/** Counts model calls per UTC day and refuses once the cap is reached. */
export class DailyBudget {
  private day = "";
  private used = 0;

  constructor(private readonly cap: number) {}

  tryConsume(now: Date = new Date()): boolean {
    const today = now.toISOString().slice(0, 10);
    if (today !== this.day) {
      this.day = today;
      this.used = 0;
    }
    if (this.used >= this.cap) return false;
    this.used++;
    return true;
  }
}

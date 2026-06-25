/**
 * IP-keyed sliding-window rate limiter for the public book-demo intake.
 *
 * Intentionally separate from `lib/rate-limiter.ts` (which is API-key scoped
 * and used by authenticated dashboard traffic). The intake form is
 * unauthenticated and needs an IP-bound LRU. State is in-memory; cold starts
 * reset the limiter — acceptable at V2 scale, revisit at production volume.
 */

const DEFAULT_LIMIT = 5;
const DEFAULT_WINDOW_MS = 60 * 60 * 1000; // 1 hour

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

class IntakeRateLimiter {
  private hits = new Map<string, number[]>();
  private limit: number;
  private windowMs: number;

  constructor(limit: number = DEFAULT_LIMIT, windowMs: number = DEFAULT_WINDOW_MS) {
    this.limit = limit;
    this.windowMs = windowMs;
  }

  private isDisabled(): boolean {
    return process.env.INTAKE_RATE_LIMIT_DISABLED === "true";
  }

  /** Returns whether the IP is under the limit without recording a hit. */
  check(ip: string): RateLimitResult {
    if (this.isDisabled()) {
      return { allowed: true, remaining: this.limit, resetAt: 0 };
    }
    const now = Date.now();
    const windowStart = now - this.windowMs;
    const hits = this.hits.get(ip) ?? [];
    const recent = hits.filter((t) => t > windowStart);
    if (recent.length >= this.limit) {
      const oldest = recent[0];
      return {
        allowed: false,
        remaining: 0,
        resetAt: oldest + this.windowMs,
      };
    }
    return {
      allowed: true,
      remaining: this.limit - recent.length,
      resetAt: now + this.windowMs,
    };
  }

  /** Records a successful submission against the IP. */
  record(ip: string): void {
    if (this.isDisabled()) return;
    const now = Date.now();
    const cutoff = now - 2 * this.windowMs; // keep 2 windows of history
    const existing = (this.hits.get(ip) ?? []).filter((t) => t > cutoff);
    existing.push(now);
    this.hits.set(ip, existing);
  }
}

export const intakeRateLimiter = new IntakeRateLimiter();
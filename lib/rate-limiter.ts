type RateLimitTier = "free" | "pro" | "enterprise";

interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  resetAt: number; // Unix ms
  limit: number;
}

const ONE_HOUR_MS = 60 * 60 * 1000;

function getTierLimit(tier: RateLimitTier): number {
  switch (tier) {
    case "free":
      return 100;
    case "pro":
      return 10000;
    case "enterprise":
      return 100000;
    default:
      return 100; // fallback
  }
}

export function getRateLimitHeaders(
  limit: number,
  remaining: number,
  resetAt: number
): Record<string, string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const resetSec = Math.floor(resetAt / 1000);
  const resetAfter = Math.max(0, resetSec - nowSec);
  return {
    "X-RateLimit-Limit": String(limit),
    "X-RateLimit-Remaining": String(Math.max(0, remaining)),
    "X-RateLimit-Reset": String(resetSec),
    "X-RateLimit-Reset-After": String(resetAfter),
  };
}

class RateLimiter {
  private requests: Map<string, number[]> = new Map();

  checkRateLimit(apiKeyId: string, tier: RateLimitTier): RateLimitCheckResult {
    const disabled = process.env.API_RATE_LIMIT_DISABLED === "true";
    const limit = getTierLimit(tier);
    const windowMs = ONE_HOUR_MS;
    const now = Date.now();

    if (disabled) {
      return {
        allowed: true,
        remaining: 999999,
        resetAt: now + windowMs,
        limit,
      };
    }

    const history = this.requests.get(apiKeyId) || [];
    const windowStart = now - windowMs;
    const recent = history.filter((ts) => ts >= windowStart);

    const remaining = Math.max(0, limit - recent.length);
    const allowed = remaining > 0;

    // Calculate resetAt as the oldest request in window + windowMs, or now+window
    const oldest = recent.length ? Math.min(...recent) : now;
    const resetAt = oldest + windowMs;

    // Update in-memory store with pruned history
    this.requests.set(apiKeyId, recent);

    return { allowed, remaining, resetAt, limit };
  }

  recordRequest(apiKeyId: string): void {
    const now = Date.now();
    const history = this.requests.get(apiKeyId) || [];
    history.push(now);

    // Basic cleanup: discard anything older than 2 windows to avoid growth
    const windowMs = ONE_HOUR_MS * 2;
    const cutoff = now - windowMs;
    const pruned = history.filter((ts) => ts >= cutoff);

    this.requests.set(apiKeyId, pruned);
  }
}

export const rateLimiter = new RateLimiter();

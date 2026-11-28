export interface CacheStats {
  hits: number;
  misses: number;
}

const cacheStats: Record<string, CacheStats> = {};

export function recordCacheHit(cacheName: string): void {
  if (!cacheStats[cacheName]) {
    cacheStats[cacheName] = { hits: 0, misses: 0 };
  }
  cacheStats[cacheName].hits += 1;
}

export function recordCacheMiss(cacheName: string): void {
  if (!cacheStats[cacheName]) {
    cacheStats[cacheName] = { hits: 0, misses: 0 };
  }
  cacheStats[cacheName].misses += 1;
}

export function getCacheStats(cacheName: string): CacheStats {
  return cacheStats[cacheName] || { hits: 0, misses: 0 };
}

export function logSlowOperation(
  label: string,
  startTimeMs: number,
  thresholdMs = 2000,
): void {
  const elapsed = Date.now() - startTimeMs;
  if (elapsed > thresholdMs) {
    console.warn(`[performance] ${label} took ${elapsed}ms`);
  }
}

export function logMemoryUsage(label: string): void {
  const memory = process.memoryUsage();
  console.info(`[performance] ${label} memory`, {
    rss: memory.rss,
    heapTotal: memory.heapTotal,
    heapUsed: memory.heapUsed,
  });
}

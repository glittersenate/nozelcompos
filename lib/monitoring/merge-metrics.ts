interface MetricBucket {
  count: number;
  totalMs: number;
}

const syncSuccessCounts: Record<string, number> = {};
const syncErrorCounts: Record<string, number> = {};
const apiResponseTimes: Record<string, MetricBucket> = {};

export function recordMergeSuccess(userId: string): void {
  syncSuccessCounts[userId] = (syncSuccessCounts[userId] || 0) + 1;
}

export function recordMergeError(userId: string, errorType: string): void {
  const key = `${userId}:${errorType}`;
  syncErrorCounts[key] = (syncErrorCounts[key] || 0) + 1;
}

export function recordMergeApiCall(endpoint: string, durationMs: number): void {
  if (!apiResponseTimes[endpoint]) {
    apiResponseTimes[endpoint] = { count: 0, totalMs: 0 };
  }
  apiResponseTimes[endpoint].count += 1;
  apiResponseTimes[endpoint].totalMs += durationMs;
}

export function getMergeMetrics() {
  return {
    syncSuccessCounts,
    syncErrorCounts,
    apiResponseTimes,
  };
}

export function exportMergePrometheusMetrics(): string {
  const lines: string[] = [];

  for (const [userId, count] of Object.entries(syncSuccessCounts)) {
    lines.push(`merge_sync_success_count{user_id="${userId}"} ${count}`);
  }

  for (const [key, count] of Object.entries(syncErrorCounts)) {
    const [userId, errorType] = key.split(":");
    lines.push(`merge_sync_error_count{user_id="${userId}",error_type="${errorType}"} ${count}`);
  }

  for (const [endpoint, bucket] of Object.entries(apiResponseTimes)) {
    const avg = bucket.count > 0 ? bucket.totalMs / bucket.count : 0;
    lines.push(
      `merge_api_response_time_ms{endpoint="${endpoint}"} ${avg.toFixed(2)}`
    );
  }

  return lines.join("\n");
}

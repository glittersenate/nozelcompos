interface MetricBucket {
  count: number;
  totalMs: number;
}

const usageCounts: Record<string, number> = {};
const errorCounts: Record<string, number> = {};
const responseTimes: Record<string, MetricBucket> = {};

export function recordCopilotUsage(event: string): void {
  usageCounts[event] = (usageCounts[event] || 0) + 1;
}

export function recordCopilotError(errorType: string): void {
  errorCounts[errorType] = (errorCounts[errorType] || 0) + 1;
}

export function recordResponseTime(endpoint: string, durationMs: number): void {
  if (!responseTimes[endpoint]) {
    responseTimes[endpoint] = { count: 0, totalMs: 0 };
  }
  responseTimes[endpoint].count += 1;
  responseTimes[endpoint].totalMs += durationMs;
}

export function getCopilotMetrics() {
  return {
    usageCounts,
    errorCounts,
    responseTimes,
  };
}

export function exportPrometheusMetrics(): string {
  const lines: string[] = [];

  for (const [event, count] of Object.entries(usageCounts)) {
    lines.push(`copilot_usage_count{event="${event}"} ${count}`);
  }

  for (const [errorType, count] of Object.entries(errorCounts)) {
    lines.push(`copilot_error_count{type="${errorType}"} ${count}`);
  }

  for (const [endpoint, bucket] of Object.entries(responseTimes)) {
    const avg = bucket.count > 0 ? bucket.totalMs / bucket.count : 0;
    lines.push(
      `copilot_response_time_ms{endpoint="${endpoint}"} ${avg.toFixed(2)}`,
    );
  }

  return lines.join("\n");
}

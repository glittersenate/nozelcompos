/**
 * Violation Query Engine for Compliance Copilot (India)
 *
 * Queries violations from the database and provides filtered, aggregated
 * results. Filtering uses structured DB columns (`violation_type`, `state`) —
 * never free-text citation parsing.
 */

import { getViolationsByCheck } from "@/lib/db/queries";
import type { Violation, ViolationSeverity } from "@/types/database";
import {
  calculateViolationAdjustment,
  type CorrectionViolation,
} from "@/lib/correction-model";
import {
  recordCacheHit,
  recordCacheMiss,
  logSlowOperation,
} from "@/lib/performance-monitor";

export interface ViolationQuery {
  analysisId: string;
  state?: string;
  violationType?: string;
  severity?: ViolationSeverity;
}

export interface ViolationQueryResult {
  violations: Violation[];
  totalCount: number;
  totalAdjustment: number;
  breakdown: Record<string, number>;
  employeeCount: number;
  states: string[];
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const queryCache = new Map<
  string,
  { expiresAt: number; value: ViolationQueryResult }
>();

function buildCacheKey(query: ViolationQuery): string {
  const stateKey = query.state ? query.state.toLowerCase() : "all";
  const typeKey = query.violationType || "all";
  const severityKey = query.severity || "all";
  return `${query.analysisId}-${stateKey}-${typeKey}-${severityKey}`;
}

function getCachedResult(key: string): ViolationQueryResult | null {
  const cached = queryCache.get(key);
  if (!cached) return null;
  if (cached.expiresAt < Date.now()) {
    queryCache.delete(key);
    return null;
  }
  return cached.value;
}

export function invalidateViolationCache(analysisId: string): void {
  for (const key of queryCache.keys()) {
    if (key.startsWith(`${analysisId}-`)) queryCache.delete(key);
  }
}

/** DB rows may carry a `state` column added by India migrations. */
type ViolationRow = Violation & {
  state?: string | null;
  shortfall?: number | null;
};

function getViolationState(violation: Violation): string {
  const state = (violation as ViolationRow).state;
  return state?.trim() || "India";
}

/** Categorize a violation type into the canonical India categories. */
export function categorizeViolationType(violationType: string): string {
  const normalized = violationType.toLowerCase().trim();
  if (
    [
      "pf_shortfall",
      "esi_shortfall",
      "tds_shortfall",
      "gratuity_shortfall",
      "bonus_shortfall",
      "minimum_wage",
      "working_hours",
      "recordkeeping",
    ].includes(normalized)
  ) {
    return normalized;
  }
  if (/provident|\bpf\b|\bepf\b/.test(normalized)) return "pf_shortfall";
  if (/\besi\b|employees? state insurance/.test(normalized)) return "esi_shortfall";
  if (/\btds\b|tax deducted/.test(normalized)) return "tds_shortfall";
  if (normalized.includes("gratuity")) return "gratuity_shortfall";
  if (normalized.includes("bonus")) return "bonus_shortfall";
  if (/minimum.?wage|\bwage\b/.test(normalized)) return "minimum_wage";
  if (/working.?hours|overtime|\bhours\b/.test(normalized)) return "working_hours";
  if (/record|payslip|paystub/.test(normalized)) return "recordkeeping";
  return normalized;
}

/** Filter by structured state/type fields only. */
function filterViolations(
  violations: Violation[],
  state?: string,
  violationType?: string,
): Violation[] {
  const requestedState = state?.trim();
  const isIndiaDefault =
    !requestedState || requestedState.toLowerCase() === "india";
  const requestedType = violationType
    ? categorizeViolationType(violationType)
    : null;

  return violations.filter((v) => {
    if (!isIndiaDefault) {
      if (
        getViolationState(v).toLowerCase() !== requestedState!.toLowerCase()
      ) {
        return false;
      }
    }
    if (requestedType && categorizeViolationType(v.violation_type) !== requestedType) {
      return false;
    }
    return true;
  });
}

function extractAllStates(violations: Violation[]): string[] {
  const states = new Set<string>();
  violations.forEach((v) => states.add(getViolationState(v)));
  return Array.from(states).sort();
}

function buildBreakdown(violations: Violation[]): Record<string, number> {
  const breakdown: Record<string, number> = {};
  violations.forEach((v) => {
    const category = categorizeViolationType(v.violation_type);
    breakdown[category] = (breakdown[category] || 0) + 1;
  });
  return breakdown;
}

function countEmployees(violations: Violation[]): number {
  return new Set(violations.map((v) => v.employee_name)).size;
}

/** Canonical adjustment for a single DB violation row. */
function adjustmentForViolation(violation: Violation): number {
  return calculateViolationAdjustment(violation as CorrectionViolation);
}

/** Query violations with optional state/type/severity filters. */
export async function queryViolations(
  query: ViolationQuery,
): Promise<ViolationQueryResult> {
  const { analysisId, state, violationType, severity } = query;

  const cacheKey = buildCacheKey(query);
  const cachedResult = getCachedResult(cacheKey);
  if (cachedResult) {
    recordCacheHit("copilot_violation_query");
    return cachedResult;
  }
  recordCacheMiss("copilot_violation_query");

  const startTime = Date.now();
  const allViolations = await getViolationsByCheck(analysisId);

  let filtered = filterViolations(allViolations, state, violationType);
  if (severity) filtered = filtered.filter((v) => v.severity === severity);

  const totalAdjustment = filtered.reduce(
    (sum, v) => sum + adjustmentForViolation(v),
    0,
  );
  const result: ViolationQueryResult = {
    violations: filtered,
    totalCount: filtered.length,
    totalAdjustment: Math.round(totalAdjustment * 100) / 100,
    breakdown: buildBreakdown(filtered),
    employeeCount: countEmployees(filtered),
    states: extractAllStates(filtered),
  };

  queryCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    value: result,
  });
  logSlowOperation("queryViolations", startTime);

  return result;
}

/** Lightweight summary used by chat/UI. */
export async function getViolationPreview(query: ViolationQuery): Promise<{
  state: string | null;
  violationType: string | null;
  employeeCount: number;
  violationCount: number;
  totalAdjustment: number;
  breakdown: Record<string, number>;
}> {
  const result = await queryViolations(query);
  return {
    state: query.state || null,
    violationType: query.violationType || null,
    employeeCount: result.employeeCount,
    violationCount: result.totalCount,
    totalAdjustment: result.totalAdjustment,
    breakdown: result.breakdown,
  };
}

export async function hasViolations(query: ViolationQuery): Promise<boolean> {
  const result = await queryViolations(query);
  return result.totalCount > 0;
}

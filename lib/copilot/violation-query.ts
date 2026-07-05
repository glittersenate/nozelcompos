/**
 * Violation Query Engine for Compliance Copilot
 *
 * Queries violations from the database and provides filtered, aggregated results
 * for the copilot workflow system.
 */

import { getViolationsByCheck } from "@/lib/db/queries";
import type { Violation, ViolationSeverity } from "@/types/database";
import type { ViolationResult } from "@/lib/compliance-analyzer";
import {
  generateCorrectionsFromViolations,
  calculateTotalAdjustment,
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
  const stateKey = query.state ? query.state.toUpperCase() : "all";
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
    if (key.startsWith(`${analysisId}-`)) {
      queryCache.delete(key);
    }
  }
}

/**
 * Extract state from violation description or metadata
 * Uses fuzzy matching for state codes in common formats
 */
function extractStateFromViolation(violation: Violation): string | null {
  const citation = violation.law_citation || "";
  if (
    citation.startsWith("CA Labor Code") ||
    citation.startsWith("IWC Wage Order")
  ) {
    return "CA";
  }
  if (citation.startsWith("NY Labor Law")) {
    return "NY";
  }
  if (citation.startsWith("Ohio Rev") || citation.startsWith("ORC")) {
    return "OH";
  }
  if (citation.startsWith("PA Minimum Wage")) {
    return "PA";
  }

  const text = [
    violation.description || "",
    violation.current_value || "",
    violation.required_value || "",
    violation.law_citation || "",
  ]
    .join(" ")
    .toUpperCase();

  // CA check
  if (
    /\bCALIFORNIA\b/i.test(text) ||
    /\bCA\b/i.test(text) ||
    /\bCA\.(?!\w)/i.test(text) ||
    /\bORANGE COUNTY\b/i.test(text) ||
    /\bLOS ANGELES\b/i.test(text) ||
    /\bSAN FRANCISCO\b/i.test(text) ||
    /\bSILICON VALLEY\b/i.test(text) ||
    /\bBERKELEY\b/i.test(text) ||
    /\bEMERYVILLE\b/i.test(text) ||
    /\bSANTA MONICA\b/i.test(text) ||
    /\bPASADENA\b/i.test(text) ||
    /\bLONG BEACH\b/i.test(text) ||
    /\bSAN JOSE\b/i.test(text)
  ) {
    return "CA";
  }

  // NY check
  if (
    /\bNEW YORK\b/i.test(text) ||
    /\bNY\b/i.test(text) ||
    /\bNYC\b/i.test(text) ||
    /\bBROOKLYN\b/i.test(text) ||
    /\bBUFFALO\b/i.test(text) ||
    /\bROCHESTER\b/i.test(text) ||
    /\bALBANY\b/i.test(text) ||
    /\bSYRACUSE\b/i.test(text) ||
    /\bYONKERS\b/i.test(text)
  ) {
    return "NY";
  }

  // OH check
  if (
    /\bOHIO\b/i.test(text) ||
    /\bOH\b/i.test(text) ||
    /\bCLEVELAND\b/i.test(text) ||
    /\bCOLUMBUS\b/i.test(text) ||
    /\bCINCINNATI\b/i.test(text)
  ) {
    return "OH";
  }

  // PA check
  if (
    /\bPENNSYLVANIA\b/i.test(text) ||
    /\bPA\b/i.test(text) ||
    /\bPHILADELPHIA\b/i.test(text) ||
    /\bPITTSBURGH\b/i.test(text)
  ) {
    return "PA";
  }

  return null;
}

/**
 * Categorize violation by type based on the violation_type field
 */
function categorizeViolationType(violationType: string): string {
  const normalized = violationType.toLowerCase();

  if (normalized.includes("overtime") || normalized.includes("ot")) {
    return "overtime";
  }
  if (
    normalized.includes("meal") ||
    normalized.includes("rest") ||
    normalized.includes("break")
  ) {
    return "meal_rest_break";
  }
  if (
    normalized.includes("waiting") ||
    normalized.includes("final_wages") ||
    normalized.includes("final wages")
  ) {
    return "waiting_time";
  }
  if (
    normalized.includes("paystub") ||
    normalized.includes("pay_stub") ||
    normalized.includes("wage_statement")
  ) {
    return "paystub";
  }
  if (
    normalized.includes("classification") &&
    !normalized.includes("misclassification")
  ) {
    return "classification";
  }
  if (
    normalized.includes("misclassification") ||
    normalized.includes("exempt")
  ) {
    return "misclassification";
  }
  if (
    normalized.includes("deduction") ||
    normalized.includes("uniform") ||
    normalized.includes("equipment")
  ) {
    return "deductions";
  }
  if (normalized.includes("sick")) {
    return "sick_leave";
  }
  if (normalized.includes("piece")) {
    return "piece_rate";
  }
  if (normalized.includes("split")) {
    return "split_shift";
  }
  if (normalized.includes("minimum") || normalized.includes("wage")) {
    return "minimum_wage";
  }

  return normalized;
}

/**
 * Calculate adjustment amount for a violation using the canonical correction model
 * Ensures totals match system-wide correction calculations
 */
function calculateViolationAdjustment(violation: Violation): number {
  // Cast Violation to ViolationResult (compatible structure)
  const violationResult: ViolationResult = {
    employee_name: violation.employee_name,
    violation_type: violation.violation_type,
    severity: violation.severity,
    description: violation.description,
    law_citation: violation.law_citation,
    penalty_estimate: violation.penalty_estimate,
    current_value: violation.current_value,
    required_value: violation.required_value,
    suggested_fix: violation.suggested_fix,
    combo_violations: violation.combo_violations || [],
    industry_context: violation.industry_context,
    detected_loopholes: [],
  };

  // Use the canonical correction model to calculate adjust amount
  const corrections = generateCorrectionsFromViolations([violationResult]);
  const totalAdjustment = calculateTotalAdjustment(corrections);
  return totalAdjustment;
}

/**
 * Filter violations by state and type
 * State filtering is normalized to uppercase for case-insensitive matching
 */
function filterViolations(
  violations: Violation[],
  state?: string,
  violationType?: string,
): Violation[] {
  // Normalize state to uppercase for consistent comparison
  const normalizedState = state ? state.toUpperCase() : undefined;

  return violations.filter((v) => {
    // Filter by state if specified
    if (normalizedState) {
      const violationState = extractStateFromViolation(v);
      // Both normalized to uppercase for comparison
      if (violationState?.toUpperCase() !== normalizedState) {
        return false;
      }
    }

    // Filter by violation type if specified
    if (violationType) {
      const categorized = categorizeViolationType(v.violation_type);
      if (categorized !== violationType) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Get all unique states from violations
 */
function extractAllStates(violations: Violation[]): string[] {
  const states = new Set<string>();
  violations.forEach((v) => {
    const state = extractStateFromViolation(v);
    if (state) states.add(state);
  });
  return Array.from(states).sort();
}

/**
 * Build breakdown of violations by sub-type
 */
function buildBreakdown(violations: Violation[]): Record<string, number> {
  const breakdown: Record<string, number> = {};

  violations.forEach((v) => {
    const category = categorizeViolationType(v.violation_type);
    breakdown[category] = (breakdown[category] || 0) + 1;
  });

  return breakdown;
}

/**
 * Count unique employees affected
 */
function countEmployees(violations: Violation[]): number {
  const employees = new Set(violations.map((v) => v.employee_name));
  return employees.size;
}

/**
 * Main function to query violations with filters
 */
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

  // Get all violations for the compliance check
  const allViolations = await getViolationsByCheck(analysisId);

  // Normalize state to uppercase for consistent filtering
  const normalizedState = state ? state.toUpperCase() : state;

  // Apply filters
  let filtered = filterViolations(
    allViolations,
    normalizedState,
    violationType,
  );

  // Filter by severity if specified
  if (severity) {
    filtered = filtered.filter((v) => v.severity === severity);
  }

  // Calculate totals
  const totalAdjustment = filtered.reduce((sum, v) => {
    return sum + calculateViolationAdjustment(v);
  }, 0);

  const breakdown = buildBreakdown(filtered);
  const employeeCount = countEmployees(filtered);
  const states = extractAllStates(filtered);

  const result = {
    violations: filtered,
    totalCount: filtered.length,
    totalAdjustment,
    breakdown,
    employeeCount,
    states,
  };

  queryCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    value: result,
  });

  logSlowOperation("queryViolations", startTime);

  return result;
}

/**
 * Get a preview summary of violations for display
 * Returns top-level stats without full violation list
 */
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

/**
 * Check if violations exist for a given query
 */
export async function hasViolations(query: ViolationQuery): Promise<boolean> {
  const result = await queryViolations(query);
  return result.totalCount > 0;
}

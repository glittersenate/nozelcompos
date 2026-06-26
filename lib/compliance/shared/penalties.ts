import type { ViolationResult } from "../../compliance-analyzer";

export interface PAGAExposure {
  totalExposure: number;
  lwdaShare: number;        // 75% of total
  employeeShare: number;    // 25% of total
  byViolationType: Record<string, number>;
  statute_of_limitations_years: number;
  tolling_applicable: boolean;
  estimated_class_size: number;
}

export function calculatePAGAExposure(
  violations: ViolationResult[],
  payPeriodsAffected: number,
  estimatedClassSize: number,
): PAGAExposure {
  const byViolationType: Record<string, number> = {};
  
  // Count counts of violations per type
  const counts: Record<string, number> = {};
  for (const v of violations) {
    counts[v.violation_type] = (counts[v.violation_type] || 0) + 1;
  }
  
  let totalExposure = 0;
  for (const [type, count] of Object.entries(counts)) {
    let penalty = 0;
    if (count > 0) {
      // First violation penalty: $100 × payPeriodsAffected
      penalty += 100 * payPeriodsAffected;
    }
    if (count > 1) {
      // Subsequent violations (if same type appears more than once): $200 × (count - 1) × payPeriodsAffected
      penalty += 200 * (count - 1) * payPeriodsAffected;
    }
    byViolationType[type] = penalty;
    totalExposure += penalty;
  }
  
  const lwdaShare = Math.round(totalExposure * 0.75 * 100) / 100;
  const employeeShare = Math.round(totalExposure * 0.25 * 100) / 100;
  
  return {
    totalExposure,
    lwdaShare,
    employeeShare,
    byViolationType,
    statute_of_limitations_years: 4,
    tolling_applicable: false,
    estimated_class_size: estimatedClassSize,
  };
}

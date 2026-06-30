/**
 * Canonical Payroll Correction Model
 *
 * Transforms compliance violations into actionable payroll earning adjustments.
 * This transformation layer sits between the compliance analyzer and payroll
 * adapters, providing a unified correction format regardless of the underlying
 * violation type.
 */

import type { ViolationResult } from "./compliance-analyzer";

// ─── Enums ────────────────────────────────────────────────────────────────────

export enum EarningType {
  REGULAR = "REGULAR",
  OVERTIME = "OVERTIME",
  DOUBLE_OVERTIME = "DOUBLE_OVERTIME",
  ADJUSTMENT = "ADJUSTMENT",
  MEAL_BREAK_PREMIUM = "MEAL_BREAK_PREMIUM",
  SPLIT_SHIFT_PREMIUM = "SPLIT_SHIFT_PREMIUM",
  REST_BREAK_PREMIUM = "REST_BREAK_PREMIUM",
  REPORTING_TIME_PAY = "REPORTING_TIME_PAY",
  SPREAD_OF_HOURS_PAY = "SPREAD_OF_HOURS_PAY",
  ON_CALL_PAY = "ON_CALL_PAY",
  CALL_IN_PAY = "CALL_IN_PAY",
  FINAL_WAGES_PENALTY = "FINAL_WAGES_PENALTY",
  SICK_LEAVE_PAY = "SICK_LEAVE_PAY",
  VACATION_PAYOUT = "VACATION_PAYOUT",
  BACK_WAGES = "BACK_WAGES",
}

// ─── Interfaces ───────────────────────────────────────────────────────────────

export interface PayrollCorrection {
  employee_id: string;
  employee_name: string;
  earning_type: EarningType;
  hours: number | null;
  rate: number | null;
  amount: number;
  reason: string;
  violation_type: string;
  severity: "critical" | "high" | "medium" | "low";
  pay_period: string | null;
  pay_period_start: string | null;
  pay_period_end: string | null;
  law_citation: string | null;
  metadata: Record<string, any>;
}

export interface CorrectionSummary {
  total_employees: number;
  total_corrections: number;
  total_adjustment_amount: number;
  by_earning_type: Record<EarningType, { count: number; amount: number }>;
  by_severity: Record<"critical" | "high" | "medium" | "low", number>;
  employees_affected: Array<{
    employee_id: string;
    employee_name: string;
    total_owed: number;
    pay_period: string | null;
  }>;
}

// ─── Parsing Helpers ──────────────────────────────────────────────────────────

const RATE_REGEX = /\$?(\d+\.?\d*)\s*\/?\s*hr/i;
const DOLLAR_REGEX = /\$(\d+(?:,\d{3})*\.?\d*)/;
const HOURS_REGEX = /(\d+\.?\d*)\s*hours?/i;
const RANGE_RATE_REGEX = /(\d+\.?\d*)\s*(?:to|-)\s*\$?(\d+\.?\d*)/;

function parseRate(text: string | null): number | null {
  if (!text) return null;
  const match = text.match(RATE_REGEX);
  return match ? parseFloat(match[1]) : null;
}

function parseDollar(text: string | null): number | null {
  if (!text) return null;
  const match = text.match(DOLLAR_REGEX);
  return match ? parseFloat(match[1].replace(/,/g, "")) : null;
}

function parseHours(text: string | null): number | null {
  if (!text) return null;
  const match = text.match(HOURS_REGEX);
  return match ? parseFloat(match[1]) : null;
}

function parseAnyNumber(text: string | null): number | null {
  if (!text) return null;
  const match = text.match(/(\d+(?:,\d{3})*\.?\d*)/);
  return match ? parseFloat(match[1].replace(/,/g, "")) : null;
}

/**
 * Try to extract a dollar amount from multiple fields, in priority order.
 * First attempts to find amounts with a `$` symbol; if none found,
 * falls back to parsing any numeric value from the fields.
 */
function extractAmount(
  penalty_estimate: string | null,
  description: string | null,
  suggested_fix: string | null,
): number {
  // Priority 1: amounts with explicit dollar signs
  const fromPenalty = parseDollar(penalty_estimate);
  if (fromPenalty !== null && fromPenalty > 0) return fromPenalty;

  const fromDescription = parseDollar(description || null);
  if (fromDescription !== null && fromDescription > 0) return fromDescription;

  const fromFix = parseDollar(suggested_fix || null);
  if (fromFix !== null && fromFix > 0) return fromFix;

  // Priority 2: fall back to any numeric value (no $ required)
  const numFromPenalty = parseAnyNumber(penalty_estimate);
  if (numFromPenalty !== null && numFromPenalty > 0) return numFromPenalty;

  const numFromDescription = parseAnyNumber(description || null);
  if (numFromDescription !== null && numFromDescription > 0)
    return numFromDescription;

  const numFromFix = parseAnyNumber(suggested_fix || null);
  if (numFromFix !== null && numFromFix > 0) return numFromFix;

  return 0;
}

/**
 * Generate a stable employee ID from the employee name.
 * In a real system this would come from the database, but for correction
 * purposes we derive a deterministic key from the name.
 */
function deriveEmployeeId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

/**
 * Derive a pay period label from a violation's description or metadata.
 * Attempts to extract date ranges like "01/01/2026 - 01/15/2026" or
 * "January 2026" from the text. Returns a formatted string or null.
 */
function derivePayPeriod(v: ViolationResult): {
  pay_period: string | null;
  pay_period_start: string | null;
  pay_period_end: string | null;
} {
  const text = [v.description, v.current_value, v.penalty_estimate]
    .filter(Boolean)
    .join(" ");

  // Try to match date range: MM/DD/YYYY - MM/DD/YYYY or YYYY-MM-DD to YYYY-MM-DD
  const rangeMatch = text.match(
    /(\d{1,2}\/\d{1,2}\/\d{4})\s*[-–to]+\s*(\d{1,2}\/\d{1,2}\/\d{4})/,
  );
  if (rangeMatch) {
    const start = rangeMatch[1];
    const end = rangeMatch[2];
    return {
      pay_period: `${start} – ${end}`,
      pay_period_start: start,
      pay_period_end: end,
    };
  }

  const isoRangeMatch = text.match(
    /(\d{4}-\d{2}-\d{2})\s*[-–to]+\s*(\d{4}-\d{2}-\d{2})/,
  );
  if (isoRangeMatch) {
    const start = isoRangeMatch[1];
    const end = isoRangeMatch[2];
    return {
      pay_period: `${start} – ${end}`,
      pay_period_start: start,
      pay_period_end: end,
    };
  }

  // Try to match month + year: "January 2026", "Jan 2026"
  const monthMatch = text.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{4})\b/i,
  );
  if (monthMatch) {
    const label = `${monthMatch[1]} ${monthMatch[2]}`;
    return {
      pay_period: label,
      pay_period_start: null,
      pay_period_end: null,
    };
  }

  return {
    pay_period: null,
    pay_period_start: null,
    pay_period_end: null,
  };
}

// ─── Violation → Correction Mapping ──────────────────────────────────────────

function mapWageViolation(v: ViolationResult): PayrollCorrection {
  const currentRate = parseRate(v.current_value);
  const requiredRate = parseRate(v.required_value);
  const hours = parseHours(v.description) ?? parseHours(v.current_value);
  const period = derivePayPeriod(v);

  let amount = 0;
  let rate: number | null = null;
  let correctionHours: number | null = null;

  if (currentRate !== null && requiredRate !== null && hours !== null) {
    rate = requiredRate - currentRate;
    correctionHours = hours;
    amount = rate * hours;
  } else {
    amount = extractAmount(v.penalty_estimate, v.description, v.suggested_fix);
    rate = requiredRate ?? currentRate;
    correctionHours = hours;
  }

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.BACK_WAGES,
    hours: correctionHours,
    rate,
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
      suggested_fix: v.suggested_fix,
    },
  };
}

function mapOvertimeViolation(v: ViolationResult): PayrollCorrection {
  const isDoubleOT =
    /double|2x|2×/i.test(v.description) ||
    /double|2x|2×/i.test(v.required_value || "");

  const hours = parseHours(v.description) ?? parseHours(v.current_value);
  const amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const period = derivePayPeriod(v);
  let rate: number | null = null;

  if (hours !== null && hours > 0 && amount > 0) {
    rate = Math.round((amount / hours) * 100) / 100;
  } else {
    rate = parseRate(v.required_value) ?? parseRate(v.current_value);
  }

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: isDoubleOT
      ? EarningType.DOUBLE_OVERTIME
      : EarningType.OVERTIME,
    hours,
    rate,
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
      is_double_ot: isDoubleOT,
    },
  };
}

function mapMealBreakViolation(v: ViolationResult): PayrollCorrection {
  const rate = parseRate(v.current_value) ?? parseRate(v.required_value);
  let amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const period = derivePayPeriod(v);

  // CA Labor Code §512: 1 hour premium at regular rate per missed meal break
  if (amount === 0 && rate !== null) {
    amount = rate;
  }

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.MEAL_BREAK_PREMIUM,
    hours: 1,
    rate,
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
      premium_type: "meal_break",
    },
  };
}

function mapRestBreakViolation(v: ViolationResult): PayrollCorrection {
  const rate = parseRate(v.current_value) ?? parseRate(v.required_value);
  let amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const period = derivePayPeriod(v);

  if (amount === 0 && rate !== null) {
    amount = rate;
  }

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.REST_BREAK_PREMIUM,
    hours: 1,
    rate,
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
      premium_type: "rest_break",
    },
  };
}

function mapAutoDeductBreakViolation(v: ViolationResult): PayrollCorrection {
  const rate = parseRate(v.current_value) ?? parseRate(v.required_value);
  const hours = parseHours(v.description) ?? parseHours(v.current_value) ?? 0.5;
  let amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const period = derivePayPeriod(v);

  if (amount === 0 && rate !== null) {
    amount = rate * hours;
  }

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.ADJUSTMENT,
    hours,
    rate,
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
      adjustment_type: "auto_deduct_break",
    },
  };
}

function mapSplitShiftViolation(v: ViolationResult): PayrollCorrection {
  const amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const rate = parseRate(v.required_value) ?? parseRate(v.current_value);
  const period = derivePayPeriod(v);

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.SPLIT_SHIFT_PREMIUM,
    hours: null,
    rate,
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
    },
  };
}

function mapReportingTimeViolation(v: ViolationResult): PayrollCorrection {
  const hours = parseHours(v.required_value) ?? parseHours(v.description) ?? 2;
  const rate = parseRate(v.current_value) ?? parseRate(v.required_value);
  let amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const period = derivePayPeriod(v);

  if (amount === 0 && rate !== null) {
    amount = rate * hours;
  }

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.REPORTING_TIME_PAY,
    hours,
    rate,
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
      minimum_hours: hours,
    },
  };
}

function mapOnCallViolation(v: ViolationResult): PayrollCorrection {
  const hours = parseHours(v.description) ?? parseHours(v.current_value);
  const rate = parseRate(v.required_value) ?? parseRate(v.current_value);
  let amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const period = derivePayPeriod(v);

  if (amount === 0 && rate !== null && hours !== null) {
    amount = rate * hours;
  }

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.ON_CALL_PAY,
    hours,
    rate,
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
    },
  };
}

function mapSpreadOfHoursViolation(v: ViolationResult): PayrollCorrection {
  const amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const rate = parseRate(v.required_value) ?? parseRate(v.current_value);
  const period = derivePayPeriod(v);

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.SPREAD_OF_HOURS_PAY,
    hours: null,
    rate,
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
    },
  };
}

function mapCallInViolation(v: ViolationResult): PayrollCorrection {
  const hours = parseHours(v.required_value) ?? parseHours(v.description) ?? 2;
  const rate = parseRate(v.current_value) ?? parseRate(v.required_value);
  let amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const period = derivePayPeriod(v);

  if (amount === 0 && rate !== null) {
    amount = rate * hours;
  }

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.CALL_IN_PAY,
    hours,
    rate,
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
    },
  };
}

function mapDeductionViolation(v: ViolationResult): PayrollCorrection {
  const amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const period = derivePayPeriod(v);

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.ADJUSTMENT,
    hours: null,
    rate: null,
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
      adjustment_type: "illegal_deduction_reimbursement",
    },
  };
}

function mapPaystubViolation(v: ViolationResult): PayrollCorrection {
  const period = derivePayPeriod(v);

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.ADJUSTMENT,
    hours: null,
    rate: null,
    amount: 0,
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
      non_monetary: true,
      action_required: "fix_paystub",
    },
  };
}

function mapSickLeaveViolation(v: ViolationResult): PayrollCorrection {
  const hours = parseHours(v.description) ?? parseHours(v.current_value);
  const rate = parseRate(v.current_value) ?? parseRate(v.required_value);
  let amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const period = derivePayPeriod(v);

  if (amount === 0 && rate !== null && hours !== null) {
    amount = rate * hours;
  }

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.SICK_LEAVE_PAY,
    hours,
    rate,
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
    },
  };
}

function mapVacationPayoutViolation(v: ViolationResult): PayrollCorrection {
  const amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const period = derivePayPeriod(v);

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.VACATION_PAYOUT,
    hours: parseHours(v.description),
    rate: parseRate(v.current_value),
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
    },
  };
}

function mapFinalWagesViolation(v: ViolationResult): PayrollCorrection {
  const amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const period = derivePayPeriod(v);

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.FINAL_WAGES_PENALTY,
    hours: null,
    rate: null,
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
      penalty_type: "waiting_time",
    },
  };
}

function mapMisclassificationViolation(v: ViolationResult): PayrollCorrection {
  const amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const period = derivePayPeriod(v);

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.BACK_WAGES,
    hours: parseHours(v.description),
    rate: parseRate(v.required_value),
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
      misclassification: true,
    },
  };
}

function mapTipViolation(v: ViolationResult): PayrollCorrection {
  const amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const period = derivePayPeriod(v);

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.BACK_WAGES,
    hours: null,
    rate: null,
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      current_value: v.current_value,
      required_value: v.required_value,
      tip_related: true,
    },
  };
}

function mapFallbackViolation(v: ViolationResult): PayrollCorrection {
  const amount = extractAmount(
    v.penalty_estimate,
    v.description,
    v.suggested_fix,
  );
  const period = derivePayPeriod(v);

  return {
    employee_id: deriveEmployeeId(v.employee_name),
    employee_name: v.employee_name,
    earning_type: EarningType.ADJUSTMENT,
    hours: parseHours(v.description),
    rate: parseRate(v.current_value),
    amount: Math.abs(amount),
    reason: v.description,
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation,
    metadata: {
      parsing_failed: true,
      current_value: v.current_value,
      required_value: v.required_value,
      original_violation: {
        violation_type: v.violation_type,
        penalty_estimate: v.penalty_estimate,
        suggested_fix: v.suggested_fix,
        combo_violations: v.combo_violations,
        industry_context: v.industry_context,
        detected_loopholes: v.detected_loopholes,
      },
    },
  };
}

/**
 * Map a single violation to one or more corrections.
 * Complex/multi-component violations (e.g. misclassification_with_overtime)
 * can produce multiple corrections.
 */
function mapViolationToCorrections(v: ViolationResult): PayrollCorrection[] {
  const corrections: PayrollCorrection[] = [];
  const type = v.violation_type.toLowerCase();

  // ── Wage Violations → BACK_WAGES ───────────────────────────────────────
  if (
    type === "minimum_wage" ||
    type === "city_county_minimum_wage" ||
    type === "piece_rate_minimum_wage" ||
    type === "piece_rate_violation"
  ) {
    corrections.push(mapWageViolation(v));
  }
  // ── Overtime Violations → OVERTIME / DOUBLE_OVERTIME ───────────────────
  else if (
    type === "overtime" ||
    type === "agricultural_overtime" ||
    type === "mandatory_overtime_limits"
  ) {
    corrections.push(mapOvertimeViolation(v));
  }
  // ── Meal Break Violations → MEAL_BREAK_PREMIUM ─────────────────────────
  else if (
    type === "meal_rest_break" ||
    type === "second_meal_period" ||
    type === "meal_break_timing"
  ) {
    corrections.push(mapMealBreakViolation(v));
  }
  // ── Auto-Deduct Break → ADJUSTMENT ─────────────────────────────────────
  else if (type === "auto_deduct_breaks") {
    corrections.push(mapAutoDeductBreakViolation(v));
  }
  // ── Piece Rate Rest Break → REST_BREAK_PREMIUM ─────────────────────────
  else if (type === "piece_rate_rest_break") {
    corrections.push(mapRestBreakViolation(v));
  }
  // ── Split Shift → SPLIT_SHIFT_PREMIUM ──────────────────────────────────
  else if (type === "split_shift_premium" || type === "split_shift") {
    corrections.push(mapSplitShiftViolation(v));
  }
  // ── Reporting Time → REPORTING_TIME_PAY ────────────────────────────────
  else if (type === "reporting_time_pay") {
    corrections.push(mapReportingTimeViolation(v));
  }
  // ── On-Call → ON_CALL_PAY ──────────────────────────────────────────────
  else if (type === "on_call_pay") {
    corrections.push(mapOnCallViolation(v));
  }
  // ── Spread of Hours → SPREAD_OF_HOURS_PAY ──────────────────────────────
  else if (type === "spread_of_hours") {
    corrections.push(mapSpreadOfHoursViolation(v));
  }
  // ── Call-In → CALL_IN_PAY ──────────────────────────────────────────────
  else if (type === "call_in_pay") {
    corrections.push(mapCallInViolation(v));
  }
  // ── Deduction / Equipment / Loan Violations → ADJUSTMENT ───────────────
  else if (
    type === "illegal_wage_deduction" ||
    type === "uniform_equipment_cost" ||
    type === "loan_deduction" ||
    type === "deductions_violation" ||
    type === "deduction"
  ) {
    corrections.push(mapDeductionViolation(v));
  }
  // ── Paystub → ADJUSTMENT (non-monetary) ────────────────────────────────
  else if (type === "paystub_violation" || type === "paystub") {
    corrections.push(mapPaystubViolation(v));
  }
  // ── Sick Leave → SICK_LEAVE_PAY ────────────────────────────────────────
  else if (
    type === "paid_sick_leave" ||
    type === "sick_leave" ||
    type === "sick_leave_violation"
  ) {
    corrections.push(mapSickLeaveViolation(v));
  }
  // ── Vacation Payout → VACATION_PAYOUT ──────────────────────────────────
  else if (type === "vacation_payout_at_termination") {
    corrections.push(mapVacationPayoutViolation(v));
  }
  // ── Final Wages → FINAL_WAGES_PENALTY ──────────────────────────────────
  else if (
    type === "final_wages_timing" ||
    type === "waiting_time" ||
    type === "waiting_time_penalty"
  ) {
    corrections.push(mapFinalWagesViolation(v));
  }
  // ── Misclassification → BACK_WAGES ────────────────────────────────────
  else if (
    type === "exempt_misclassification" ||
    type === "misclassification" ||
    type === "classification"
  ) {
    corrections.push(mapMisclassificationViolation(v));
  }
  // ── Tip Violations → BACK_WAGES ───────────────────────────────────────
  else if (type === "tip_credit_abuse" || type === "illegal_tip_pooling") {
    corrections.push(mapTipViolation(v));
  }
  // ── Shift Differential → BACK_WAGES ───────────────────────────────────
  else if (type === "shift_differential_underpayment") {
    corrections.push(mapWageViolation(v));
  }
  // ── Fallback ──────────────────────────────────────────────────────────
  else {
    corrections.push(mapFallbackViolation(v));
  }

  // ── Combo violations: generate additional corrections ──────────────────
  if (v.combo_violations && v.combo_violations.length > 0) {
    for (const comboType of v.combo_violations) {
      // Avoid duplicating the primary violation type
      if (comboType.toLowerCase() === type) continue;

      const comboViolation: ViolationResult = {
        ...v,
        violation_type: comboType,
        combo_violations: [], // prevent infinite recursion
      };
      const comboCorrected = mapViolationToCorrections(comboViolation);
      for (const c of comboCorrected) {
        c.metadata.combo_parent = type;
      }
      corrections.push(...comboCorrected);
    }
  }

  return corrections;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Take a free-text violation reason and shrink it to one short audit line.
 * The compliance analyzer emits descriptions that run 200-400 chars each —
 * those are useful in chat replies but unusable in a payroll CSV cell that
 * an employer will eyeball row-by-row.
 *
 * Strategy: keep the first sentence (split at `.` `!` `?` followed by a
 * space, or at `;`), then hard-cap at `maxLen`. Avoids slicing inside a
 * decimal like "Worked 40.5 hours" — we require whitespace after the
 * punctuation.
 */
function summarizeReasonForCsv(reason: string, maxLen = 80): string {
  if (!reason) return "";
  const firstSentence = reason.split(/[.!?]\s|;/, 1)[0]?.trim() ?? "";
  const candidate = firstSentence.length > 0 ? firstSentence : reason.trim();
  if (candidate.length <= maxLen) return candidate;
  return `${candidate.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Generate payroll corrections from compliance violations.
 *
 * Transforms each violation into one or more `PayrollCorrection` objects
 * with calculated amounts, earning types, and full traceability back to
 * the original violation.
 */
export function generateCorrectionsFromViolations(
  violations: ViolationResult[],
): PayrollCorrection[] {
  const corrections: PayrollCorrection[] = [];

  for (const v of violations) {
    const mapped = mapViolationToCorrections(v);
    corrections.push(...mapped);
  }

  return corrections;
}

/**
 * Aggregate corrections by employee and earning type.
 *
 * Combines multiple corrections of the same earning type for the same
 * employee into a single correction with summed amounts, merged reasons,
 * and the highest severity level.
 */
export function aggregateCorrections(
  corrections: PayrollCorrection[],
): PayrollCorrection[] {
  const severityRank: Record<string, number> = {
    critical: 4,
    high: 3,
    medium: 2,
    low: 1,
  };

  const groups = new Map<string, PayrollCorrection[]>();

  for (const c of corrections) {
    const key = `${c.employee_id}::${c.earning_type}`;
    const group = groups.get(key);
    if (group) {
      group.push(c);
    } else {
      groups.set(key, [c]);
    }
  }

  const aggregated: PayrollCorrection[] = [];

  for (const [, group] of groups) {
    if (group.length === 1) {
      aggregated.push(group[0]);
      continue;
    }

    const totalAmount = group.reduce((sum, c) => sum + c.amount, 0);
    const totalHours = group.every((c) => c.hours !== null)
      ? group.reduce((sum, c) => sum + (c.hours ?? 0), 0)
      : null;
    // Dedupe reasons, then shrink each to a single short sentence. The raw
    // violation descriptions are 200-400 chars each — great in chat replies,
    // unusable in a payroll CSV cell. We keep enough context to identify the
    // violation at a glance without blowing past column width.
    const combinedReasons = [...new Set(group.map((c) => c.reason))]
      .map((r) => summarizeReasonForCsv(r))
      .filter(Boolean)
      .join("; ");
    const highestSeverity = group.reduce(
      (highest, c) =>
        (severityRank[c.severity] || 0) > (severityRank[highest] || 0)
          ? c.severity
          : highest,
      group[0].severity,
    );
    const mergedMetadata = group.reduce(
      (merged, c) => ({ ...merged, ...c.metadata }),
      {} as Record<string, any>,
    );

    // Collect all law citations
    const citations = [
      ...new Set(group.map((c) => c.law_citation).filter(Boolean)),
    ];
    // Collect all violation types
    const violationTypes = [...new Set(group.map((c) => c.violation_type))];

    // Collect unique pay periods
    const payPeriods = [
      ...new Set(group.map((c) => c.pay_period).filter(Boolean)),
    ];

    aggregated.push({
      employee_id: group[0].employee_id,
      employee_name: group[0].employee_name,
      earning_type: group[0].earning_type,
      hours: totalHours,
      rate: group[0].rate,
      amount: Math.round(totalAmount * 100) / 100,
      reason: combinedReasons,
      violation_type: violationTypes.join(", "),
      severity: highestSeverity,
      pay_period: payPeriods.length > 0 ? payPeriods.join("; ") : null,
      pay_period_start: group[0].pay_period_start,
      pay_period_end: group[0].pay_period_end,
      law_citation: citations.join("; "),
      metadata: {
        ...mergedMetadata,
        aggregated_count: group.length,
        aggregated_violation_types: violationTypes,
      },
    });
  }

  return aggregated;
}

// ─── Validation & Formatting ──────────────────────────────────────────────────

/**
 * Validate that a correction has all required fields and consistent data.
 */
export function validateCorrection(correction: PayrollCorrection): boolean {
  if (!correction.employee_id || !correction.employee_name) return false;
  if (typeof correction.amount !== "number" || isNaN(correction.amount))
    return false;
  if (!Object.values(EarningType).includes(correction.earning_type))
    return false;

  // If hours are provided, rate should be too (and vice-versa) for hourly types
  const hourlyTypes = [
    EarningType.REGULAR,
    EarningType.OVERTIME,
    EarningType.DOUBLE_OVERTIME,
    EarningType.REPORTING_TIME_PAY,
    EarningType.ON_CALL_PAY,
    EarningType.CALL_IN_PAY,
    EarningType.SICK_LEAVE_PAY,
  ];
  if (hourlyTypes.includes(correction.earning_type)) {
    if (correction.hours !== null && correction.rate === null) return false;
  }

  return true;
}

/**
 * Format a correction amount as a currency string.
 *
 * - Positive amounts: `$1,234.56`
 * - Negative amounts (deductions): `($123.45)`
 */
export function formatCorrectionAmount(amount: number): string {
  const absAmount = Math.abs(amount);
  const formatted = absAmount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  if (amount < 0) {
    return `($${formatted})`;
  }
  return `$${formatted}`;
}

/**
 * Calculate the total adjustment from a list of corrections.
 * Positive result = total owed to employees.
 */
export function calculateTotalAdjustment(
  corrections: PayrollCorrection[],
): number {
  const total = corrections.reduce((sum, c) => sum + c.amount, 0);
  return Math.round(total * 100) / 100;
}

// ─── Summary Generation ───────────────────────────────────────────────────────

/**
 * Generate a structured summary of all corrections.
 */
export function generateCorrectionSummary(
  corrections: PayrollCorrection[],
): CorrectionSummary {
  // Initialize by_earning_type with all earning types
  const byEarningType = {} as Record<
    EarningType,
    { count: number; amount: number }
  >;
  for (const et of Object.values(EarningType)) {
    byEarningType[et] = { count: 0, amount: 0 };
  }

  // Initialize by_severity
  const bySeverity: Record<"critical" | "high" | "medium" | "low", number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };

  // Per-employee accumulator
  const employeeMap = new Map<
    string,
    {
      employee_id: string;
      employee_name: string;
      total_owed: number;
      pay_period: string | null;
    }
  >();

  for (const c of corrections) {
    // By earning type
    byEarningType[c.earning_type].count += 1;
    byEarningType[c.earning_type].amount =
      Math.round((byEarningType[c.earning_type].amount + c.amount) * 100) / 100;

    // By severity
    bySeverity[c.severity] += 1;

    // Per employee
    const existing = employeeMap.get(c.employee_id);
    if (existing) {
      existing.total_owed =
        Math.round((existing.total_owed + c.amount) * 100) / 100;
      // Keep the first non-null pay_period encountered
      if (!existing.pay_period && c.pay_period) {
        existing.pay_period = c.pay_period;
      }
    } else {
      employeeMap.set(c.employee_id, {
        employee_id: c.employee_id,
        employee_name: c.employee_name,
        total_owed: c.amount,
        pay_period: c.pay_period,
      });
    }
  }

  // Sort employees by total_owed descending
  const employeesAffected = Array.from(employeeMap.values()).sort(
    (a, b) => b.total_owed - a.total_owed,
  );

  return {
    total_employees: employeesAffected.length,
    total_corrections: corrections.length,
    total_adjustment_amount: calculateTotalAdjustment(corrections),
    by_earning_type: byEarningType,
    by_severity: bySeverity,
    employees_affected: employeesAffected,
  };
}

// ─── Test Data Generators ─────────────────────────────────────────────────────

/**
 * Create a mock ViolationResult for development/testing.
 */
export function createMockViolation(
  overrides?: Partial<ViolationResult>,
): ViolationResult {
  return {
    employee_name: "John Doe",
    violation_type: "minimum_wage",
    severity: "high",
    description:
      "Employee paid $12.00/hr, below California minimum wage of $16.00/hr for 40 hours worked",
    law_citation: "CA Labor Code §1182.12",
    penalty_estimate: "$160.00 in back wages owed",
    current_value: "$12.00/hr",
    required_value: "$16.00/hr",
    suggested_fix:
      "Increase hourly rate to at least $16.00/hr and pay $160.00 in back wages",
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
    ...overrides,
  };
}

/**
 * Create a mock PayrollCorrection for development/testing.
 */
export function createMockCorrection(
  overrides?: Partial<PayrollCorrection>,
): PayrollCorrection {
  return {
    employee_id: "john_doe",
    employee_name: "John Doe",
    earning_type: EarningType.BACK_WAGES,
    hours: 40,
    rate: 4,
    amount: 160,
    reason:
      "Employee paid $12.00/hr, below California minimum wage of $16.00/hr for 40 hours worked",
    violation_type: "minimum_wage",
    severity: "high",
    pay_period: null,
    pay_period_start: null,
    pay_period_end: null,
    law_citation: "CA Labor Code §1182.12",
    metadata: {
      current_value: "$12.00/hr",
      required_value: "$16.00/hr",
    },
    ...overrides,
  };
}

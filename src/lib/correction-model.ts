/**
 * Canonical payroll correction model (India).
 *
 * Turns compliance violations into payroll earning adjustments using three
 * generic components: back pay, statutory dues and other adjustments. Amounts
 * come from the violation's `shortfall` field (preferred) or, when only a
 * free-text estimate is available, from `penalty_estimate`.
 *
 * The model is deliberately independent of the compliance and payroll
 * engines: it only describes the correction transport shape.
 */

// ─── Enums ────────────────────────────────────────────────────────────────────

export enum EarningType {
  BACK_PAY = "back_pay",
  STATUTORY_DUES = "statutory_dues",
  OTHER_ADJUSTMENT = "other_adjustment",
}

// ─── Interfaces ───────────────────────────────────────────────────────────────

export type CorrectionSeverity = "critical" | "high" | "medium" | "low";

/** Structural input accepted by the correction model (DB rows included). */
export interface CorrectionViolation {
  employee_name: string;
  violation_type: string;
  severity: CorrectionSeverity;
  description?: string | null;
  law_citation?: string | null;
  penalty_estimate?: string | null;
  current_value?: string | null;
  required_value?: string | null;
  suggested_fix?: string | null;
  /** Monetary shortfall detected by the India compliance engine. */
  shortfall?: number | null;
  due_amount?: number | null;
  paid_amount?: number | null;
  combo_violations?: string[] | null;
  industry_context?: string | null;
  detected_loopholes?: string[] | null;
}

export interface PayrollCorrection {
  employee_id: string;
  employee_name: string;
  earning_type: EarningType;
  hours: number | null;
  rate: number | null;
  amount: number;
  reason: string;
  violation_type: string;
  severity: CorrectionSeverity;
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
  by_severity: Record<CorrectionSeverity, number>;
  employees_affected: Array<{
    employee_id: string;
    employee_name: string;
    total_owed: number;
    pay_period: string | null;
  }>;
}

// ─── Parsing helpers ──────────────────────────────────────────────────────────

const AMOUNT_REGEX = /₹?\s*(\d+(?:,\d{3})*(?:\.\d+)?)/;
const HOURS_REGEX = /(\d+(?:\.\d+)?)\s*hours?/i;
const RATE_REGEX = /₹?\s*(\d+(?:\.\d+)?)\s*(?:\/|per\s*)?(?:hr|hour|day)/i;

function parseAmount(text: string | null | undefined): number | null {
  if (!text) return null;
  const match = text.match(AMOUNT_REGEX);
  if (!match) return null;
  const value = parseFloat(match[1].replace(/,/g, ""));
  return Number.isFinite(value) ? value : null;
}

function parseHours(text: string | null | undefined): number | null {
  if (!text) return null;
  const match = text.match(HOURS_REGEX);
  return match ? parseFloat(match[1]) : null;
}

function parseRate(text: string | null | undefined): number | null {
  if (!text) return null;
  const match = text.match(RATE_REGEX);
  return match ? parseFloat(match[1]) : null;
}

/** Resolve the monetary amount for a violation, in priority order. */
export function extractViolationAmount(v: CorrectionViolation): number {
  if (typeof v.shortfall === "number" && Number.isFinite(v.shortfall)) {
    return Math.abs(v.shortfall);
  }
  const candidates = [v.penalty_estimate, v.description, v.suggested_fix];
  for (const candidate of candidates) {
    const value = parseAmount(candidate);
    if (value !== null && value > 0) return value;
  }
  // Last resort: due − paid, when both are provided.
  if (
    typeof v.due_amount === "number" &&
    typeof v.paid_amount === "number"
  ) {
    return Math.max(0, Math.abs(v.due_amount - v.paid_amount));
  }
  return 0;
}

function deriveEmployeeId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function derivePayPeriod(v: CorrectionViolation): {
  pay_period: string | null;
  pay_period_start: string | null;
  pay_period_end: string | null;
} {
  const text = [v.description, v.current_value, v.penalty_estimate]
    .filter(Boolean)
    .join(" ");

  const rangeMatch = text.match(
    /(\d{1,2}\/\d{1,2}\/\d{4})\s*[-–to]+\s*(\d{1,2}\/\d{1,2}\/\d{4})/,
  );
  if (rangeMatch) {
    return {
      pay_period: `${rangeMatch[1]} – ${rangeMatch[2]}`,
      pay_period_start: rangeMatch[1],
      pay_period_end: rangeMatch[2],
    };
  }
  const isoRangeMatch = text.match(
    /(\d{4}-\d{2}-\d{2})\s*[-–to]+\s*(\d{4}-\d{2}-\d{2})/,
  );
  if (isoRangeMatch) {
    return {
      pay_period: `${isoRangeMatch[1]} – ${isoRangeMatch[2]}`,
      pay_period_start: isoRangeMatch[1],
      pay_period_end: isoRangeMatch[2],
    };
  }
  const monthMatch = text.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})\b/i,
  );
  if (monthMatch) {
    return {
      pay_period: `${monthMatch[1]} ${monthMatch[2]}`,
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

// ─── Violation → correction mapping ──────────────────────────────────────────

const STATUTORY_TYPES = new Set([
  "pf_shortfall",
  "esi_shortfall",
  "tds_shortfall",
  "gratuity_shortfall",
  "bonus_shortfall",
]);
const WAGE_TYPES = new Set(["minimum_wage", "working_hours"]);

function earningTypeFor(violationType: string): EarningType {
  const normalized = violationType.toLowerCase().trim();
  if (STATUTORY_TYPES.has(normalized)) return EarningType.STATUTORY_DUES;
  if (WAGE_TYPES.has(normalized)) return EarningType.BACK_PAY;
  return EarningType.OTHER_ADJUSTMENT;
}

function mapViolation(v: CorrectionViolation): PayrollCorrection {
  const period = derivePayPeriod(v);
  const earningType = earningTypeFor(v.violation_type);
  const isRecordkeeping = v.violation_type.toLowerCase() === "recordkeeping";
  const amount = isRecordkeeping ? 0 : extractViolationAmount(v);

  return {
    employee_id: deriveEmployeeId(v.employee_name || "unknown"),
    employee_name: v.employee_name,
    earning_type: earningType,
    hours: parseHours(v.description) ?? parseHours(v.current_value),
    rate: parseRate(v.required_value) ?? parseRate(v.current_value),
    amount: Math.abs(Math.round(amount * 100) / 100),
    reason: v.description || v.violation_type.replace(/_/g, " "),
    violation_type: v.violation_type,
    severity: v.severity,
    pay_period: period.pay_period,
    pay_period_start: period.pay_period_start,
    pay_period_end: period.pay_period_end,
    law_citation: v.law_citation ?? null,
    metadata: {
      current_value: v.current_value ?? null,
      required_value: v.required_value ?? null,
      suggested_fix: v.suggested_fix ?? null,
      shortfall: v.shortfall ?? null,
      non_monetary: isRecordkeeping,
    },
  };
}

/**
 * Map one violation to one or more corrections. Combo violations are handled
 * generically (no jurisdiction-specific rules) and recursion is bounded.
 */
function mapViolationToCorrections(
  v: CorrectionViolation,
  depth = 0,
): PayrollCorrection[] {
  const corrections = [mapViolation(v)];
  if (depth >= 2 || !v.combo_violations?.length) return corrections;

  for (const comboType of v.combo_violations) {
    if (comboType.toLowerCase() === v.violation_type.toLowerCase()) continue;
    const comboCorrections = mapViolationToCorrections(
      { ...v, violation_type: comboType, combo_violations: [] },
      depth + 1,
    );
    for (const correction of comboCorrections) {
      correction.metadata.combo_parent = v.violation_type;
    }
    corrections.push(...comboCorrections);
  }
  return corrections;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Trim a long violation description to one short audit line suitable for a
 * CSV cell or an email bullet.
 */
function summarizeReasonForCsv(reason: string, maxLen = 80): string {
  if (!reason) return "";
  const firstSentence = reason.split(/[.!?]\s|;/, 1)[0]?.trim() ?? "";
  const candidate = firstSentence.length > 0 ? firstSentence : reason.trim();
  if (candidate.length <= maxLen) return candidate;
  return `${candidate.slice(0, maxLen - 1).trimEnd()}…`;
}

/** Transform violations into payroll corrections. */
export function generateCorrectionsFromViolations(
  violations: CorrectionViolation[],
): PayrollCorrection[] {
  const corrections: PayrollCorrection[] = [];
  for (const violation of violations) {
    corrections.push(...mapViolationToCorrections(violation));
  }
  return corrections;
}

/** Adjustment amount owed for a single violation. */
export function calculateViolationAdjustment(
  violation: CorrectionViolation,
): number {
  const corrections = generateCorrectionsFromViolations([violation]);
  return calculateTotalAdjustment(corrections);
}

/**
 * Combine corrections for the same employee + component into one row.
 */
export function aggregateCorrections(
  corrections: PayrollCorrection[],
): PayrollCorrection[] {
  const severityRank: Record<CorrectionSeverity, number> = {
    critical: 4,
    high: 3,
    medium: 2,
    low: 1,
  };

  const groups = new Map<string, PayrollCorrection[]>();
  for (const c of corrections) {
    const key = `${c.employee_id}::${c.earning_type}`;
    const group = groups.get(key);
    if (group) group.push(c);
    else groups.set(key, [c]);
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
    const citations = [
      ...new Set(group.map((c) => c.law_citation).filter(Boolean)),
    ];
    const violationTypes = [...new Set(group.map((c) => c.violation_type))];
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

// ─── Validation & formatting ──────────────────────────────────────────────────

export function validateCorrection(correction: PayrollCorrection): boolean {
  if (!correction.employee_id || !correction.employee_name) return false;
  if (typeof correction.amount !== "number" || isNaN(correction.amount))
    return false;
  return Object.values(EarningType).includes(correction.earning_type);
}

/** Format an amount in Indian rupees. */
export function formatCorrectionAmount(amount: number): string {
  const absAmount = Math.abs(amount);
  const formatted = absAmount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return amount < 0 ? `(₹${formatted})` : `₹${formatted}`;
}

export function calculateTotalAdjustment(
  corrections: PayrollCorrection[],
): number {
  const total = corrections.reduce((sum, c) => sum + c.amount, 0);
  return Math.round(total * 100) / 100;
}

// ─── Summary ──────────────────────────────────────────────────────────────────

export function generateCorrectionSummary(
  corrections: PayrollCorrection[],
): CorrectionSummary {
  const byEarningType = {} as Record<
    EarningType,
    { count: number; amount: number }
  >;
  for (const earningType of Object.values(EarningType)) {
    byEarningType[earningType] = { count: 0, amount: 0 };
  }

  const bySeverity: Record<CorrectionSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };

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
    byEarningType[c.earning_type].count += 1;
    byEarningType[c.earning_type].amount =
      Math.round((byEarningType[c.earning_type].amount + c.amount) * 100) / 100;
    bySeverity[c.severity] += 1;

    const existing = employeeMap.get(c.employee_id);
    if (existing) {
      existing.total_owed =
        Math.round((existing.total_owed + c.amount) * 100) / 100;
      if (!existing.pay_period && c.pay_period) existing.pay_period = c.pay_period;
    } else {
      employeeMap.set(c.employee_id, {
        employee_id: c.employee_id,
        employee_name: c.employee_name,
        total_owed: c.amount,
        pay_period: c.pay_period,
      });
    }
  }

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

// ─── Development fixtures ────────────────────────────────────────────────────

export function createMockViolation(
  overrides?: Partial<CorrectionViolation>,
): CorrectionViolation {
  return {
    employee_name: "Aarav Sharma",
    violation_type: "pf_shortfall",
    severity: "high",
    description:
      "Provident fund contribution of ₹1,200 short for the month of November 2026.",
    law_citation: "Employees' Provident Funds and Miscellaneous Provisions Act, 1952",
    penalty_estimate: "₹1,200.00 statutory dues payable",
    current_value: "₹800.00 contributed",
    required_value: "₹2,000.00 required",
    suggested_fix: "Deposit the ₹1,200 shortfall with the EPFO.",
    shortfall: 1200,
    combo_violations: [],
    industry_context: null,
    ...overrides,
  };
}

export function createMockCorrection(
  overrides?: Partial<PayrollCorrection>,
): PayrollCorrection {
  return {
    employee_id: "aarav_sharma",
    employee_name: "Aarav Sharma",
    earning_type: EarningType.STATUTORY_DUES,
    hours: null,
    rate: null,
    amount: 1200,
    reason: "Provident fund contribution shortfall for November 2026.",
    violation_type: "pf_shortfall",
    severity: "high",
    pay_period: null,
    pay_period_start: null,
    pay_period_end: null,
    law_citation: "Employees' Provident Funds and Miscellaneous Provisions Act, 1952",
    metadata: { shortfall: 1200 },
    ...overrides,
  };
}

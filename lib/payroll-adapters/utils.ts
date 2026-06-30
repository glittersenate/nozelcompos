/**
 * Shared Utilities for Payroll Adapters
 *
 * Pure helper functions used across all adapters to ensure consistent
 * formatting, aggregation, and data sanitization.
 */

import { EarningType, type PayrollCorrection } from "../correction-model";

// ─── Aggregation ──────────────────────────────────────────────────────────────

export interface AggregatedCorrection {
  employee_id: string;
  employee_name: string;
  earning_type: EarningType;
  total_hours: number;
  rate: number | null;
  total_amount: number;
  reasons: string[];
  pay_period: string | null;
  pay_period_start: string | null;
  pay_period_end: string | null;
}

/**
 * Group corrections by employee_id + earning_type, summing hours and amounts.
 * Used by adapters that want one row per employee per earning type (e.g. Gusto,
 * QuickBooks) rather than one row per correction.
 */
export function aggregateByEmployee(
  corrections: PayrollCorrection[],
): AggregatedCorrection[] {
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

  const result: AggregatedCorrection[] = [];

  // Pre-compute the base (REGULAR) rate per employee so aggregated rows
  // for overtime / premium earning types don't overwrite it.
  const regularRateByEmployee = new Map<string, number>();
  for (const c of corrections) {
    if (
      c.earning_type === EarningType.REGULAR &&
      c.rate !== null &&
      !regularRateByEmployee.has(c.employee_id)
    ) {
      regularRateByEmployee.set(c.employee_id, c.rate);
    }
  }

  for (const group of groups.values()) {
    const totalHours = group.reduce((sum, c) => sum + (c.hours ?? 0), 0);
    const totalAmount = group.reduce((sum, c) => sum + c.amount, 0);
    const reasons = group.map((c) => c.reason).filter(Boolean);

    // Collect pay period info from first correction that has it
    const withPeriod = group.find((c) => c.pay_period !== null);

    // Prefer the REGULAR rate for this employee; fall back to first non-null
    const employeeId = group[0].employee_id;
    const rate =
      regularRateByEmployee.get(employeeId) ??
      group.find((c) => c.rate !== null)?.rate ??
      null;

    result.push({
      employee_id: employeeId,
      employee_name: group[0].employee_name,
      earning_type: group[0].earning_type,
      total_hours: Math.round(totalHours * 100) / 100,
      rate,
      total_amount: Math.round(totalAmount * 100) / 100,
      reasons,
      pay_period: withPeriod?.pay_period ?? null,
      pay_period_start: withPeriod?.pay_period_start ?? null,
      pay_period_end: withPeriod?.pay_period_end ?? null,
    });
  }

  return result;
}

/**
 * Per-row (per-code × per-employee × per-date) aggregation for adapters
 * that emit one row per system earning code (ADP, Paychex, Workday).
 *
 * Why this exists separately from `aggregateByEmployee`: several of our
 * internal EarningTypes collapse onto the same payroll-system code (e.g.
 * `ADJUSTMENT` and `BACK_WAGES` both → ADP `BAK`). Aggregating only by
 * EarningType would emit two `BAK` rows for one employee, which trips
 * the importer into double-paying. This helper lets each adapter pass
 * in the actual code (via `codeFor`) and groups on the result.
 *
 * Zero-amount rows are dropped — non-monetary violations (paystub,
 * missing-required-action items) should be visible to the employer in
 * chat/preview but not in the import file.
 *
 * Hours are summed when every correction in the group has hours;
 * otherwise left null so the importer can decide what to do.
 */
export interface PerCodeAggregated {
  employee_id: string;
  employee_name: string;
  code: string;
  hours: number | null;
  rate: number | null;
  amount: number;
  date: string;
  sources: EarningType[]; // internal types that rolled up into this code
}

export function aggregateByPayrollCode<TDate extends string | null>(
  corrections: PayrollCorrection[],
  codeFor: (type: EarningType) => string,
  dateFor: (c: PayrollCorrection) => TDate,
): PerCodeAggregated[] {
  const groups = new Map<
    string,
    { correction: PayrollCorrection; code: string }[]
  >();

  for (const c of corrections) {
    const code = codeFor(c.earning_type);
    const date = dateFor(c);
    const key = `${c.employee_id}::${code}::${date ?? ""}`;
    const group = groups.get(key) ?? [];
    group.push({ correction: c, code });
    groups.set(key, group);
  }

  const result: PerCodeAggregated[] = [];

  for (const group of groups.values()) {
    const totalAmount = group.reduce((sum, x) => sum + x.correction.amount, 0);

    // Skip zero-amount rows — they come from non-monetary violations
    // (paystub, missing data flags). The employer has already seen
    // them in the preview; the import file should only carry payroll.
    if (Math.round(totalAmount * 100) === 0) continue;

    const hoursNullable = group.every((x) => x.correction.hours !== null);
    const totalHours = hoursNullable
      ? group.reduce((sum, x) => sum + (x.correction.hours ?? 0), 0)
      : null;

    // Prefer the highest non-null rate — overtime rows compute their own rate
    // via (amount / hours), the source of truth is the row that had a real
    // hourly figure attached.
    const rate =
      group.find((x) => x.correction.rate !== null)?.correction.rate ?? null;

    // Dedupe internal earning types so the row knows what rolled up.
    const sources = Array.from(
      new Set(group.map((x) => x.correction.earning_type)),
    );

    const first = group[0].correction;
    result.push({
      employee_id: first.employee_id,
      employee_name: first.employee_name,
      code: group[0].code,
      hours:
        totalHours !== null ? Math.round(totalHours * 100) / 100 : null,
      rate,
      amount: Math.round(totalAmount * 100) / 100,
      date: dateFor(first) ?? "",
      sources,
    });
  }

  return result;
}

// ─── Formatting ───────────────────────────────────────────────────────────────

/**
 * Format a number as a currency string with 2 decimal places.
 * Returns "0.00" for zero/null/undefined.
 */
export function formatCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(amount)) return "0.00";
  return (Math.round(amount * 100) / 100).toFixed(2);
}

/**
 * Format hours to 2 decimal places, or return empty string for null.
 */
export function formatHours(hours: number | null | undefined): string {
  if (hours === null || hours === undefined || isNaN(hours)) return "";
  return (Math.round(hours * 100) / 100).toFixed(2);
}

/**
 * Clean an employee ID for CSV safety — strip commas, quotes, and
 * leading/trailing whitespace.
 */
export function sanitizeEmployeeId(id: string): string {
  return id.replace(/[",]/g, "").replace(/\s+/g, "_").trim();
}

/**
 * Generate a human-readable pay period label from start/end dates.
 * Returns the pay_period field if available, otherwise builds from start/end,
 * otherwise returns empty string.
 */
export function generatePayPeriodLabel(
  payPeriod: string | null,
  start: string | null,
  end: string | null,
): string {
  if (payPeriod) return payPeriod;
  if (start && end) return `${start} – ${end}`;
  if (start) return `From ${start}`;
  if (end) return `Through ${end}`;
  return "";
}

// ─── Display Name Mapping ─────────────────────────────────────────────────────

const EARNING_TYPE_DISPLAY_NAMES: Record<EarningType, string> = {
  [EarningType.REGULAR]: "Regular Pay",
  [EarningType.OVERTIME]: "Overtime Pay",
  [EarningType.DOUBLE_OVERTIME]: "Double Overtime Pay",
  [EarningType.ADJUSTMENT]: "Adjustment",
  [EarningType.MEAL_BREAK_PREMIUM]: "Meal Break Premium",
  [EarningType.SPLIT_SHIFT_PREMIUM]: "Split Shift Premium",
  [EarningType.REST_BREAK_PREMIUM]: "Rest Break Premium",
  [EarningType.REPORTING_TIME_PAY]: "Reporting Time Pay",
  [EarningType.SPREAD_OF_HOURS_PAY]: "Spread of Hours Pay",
  [EarningType.ON_CALL_PAY]: "On-Call Pay",
  [EarningType.CALL_IN_PAY]: "Call-In Pay",
  [EarningType.FINAL_WAGES_PENALTY]: "Final Wages Penalty",
  [EarningType.SICK_LEAVE_PAY]: "Sick Leave Pay",
  [EarningType.VACATION_PAYOUT]: "Vacation Payout",
  [EarningType.BACK_WAGES]: "Back Wages",
};

/** Short slug for CSV audit columns — fits cleanly in a Notes/Memo/Comment
 * cell next to a dollar amount without forcing the row to wrap. */
const EARNING_TYPE_SLUGS: Record<EarningType, string> = {
  [EarningType.REGULAR]: "REG",
  [EarningType.OVERTIME]: "OT",
  [EarningType.DOUBLE_OVERTIME]: "DT",
  [EarningType.ADJUSTMENT]: "ADJ",
  [EarningType.MEAL_BREAK_PREMIUM]: "MEAL",
  [EarningType.SPLIT_SHIFT_PREMIUM]: "SPLIT",
  [EarningType.REST_BREAK_PREMIUM]: "REST",
  [EarningType.REPORTING_TIME_PAY]: "REPORT",
  [EarningType.SPREAD_OF_HOURS_PAY]: "SPREAD",
  [EarningType.ON_CALL_PAY]: "ONCALL",
  [EarningType.CALL_IN_PAY]: "CALLIN",
  [EarningType.FINAL_WAGES_PENALTY]: "FINAL_WAGES",
  [EarningType.SICK_LEAVE_PAY]: "SICK",
  [EarningType.VACATION_PAYOUT]: "VAC",
  [EarningType.BACK_WAGES]: "BACKWAGES",
};

/**
 * Convert an EarningType enum value to a human-readable display string.
 */
export function earningTypeToDisplayName(type: EarningType): string {
  return EARNING_TYPE_DISPLAY_NAMES[type] ?? type;
}

/**
 * Convert an EarningType to a short audit slug — e.g. "MEAL_BREAK_PREMIUM"
 * becomes "MEAL". Use this in CSV Notes / Memo / Comment cells where long
 * English labels blow past column width and obscure the actual correction
 * amounts.
 */
export function earningTypeToSlug(type: EarningType): string {
  return EARNING_TYPE_SLUGS[type] ?? type;
}

/**
 * Trim a free-text violation reason to a single short audit line. The DB
 * reasons come from compliance-analyzer output and run 200-400 chars each
 * — that's the right level of detail for a chat reply but far too noisy
 * for a payroll CSV cell that the employer (or their payroll processor)
 * will eyeball row-by-row.
 *
 * Strategy: take only the first sentence (stops at the first `.` or `;`)
 * and cap the result at `maxLen` chars. Falls back to the original if no
 * natural break is found.
 */
export function summarizeReasonForCsv(
  reason: string,
  maxLen = 80,
): string {
  if (!reason) return "";

  // Take the first sentence (split at . ! ? followed by whitespace, or ;).
  // Avoids slicing inside a decimal like "Worked 40.5 hours" — we require
  // a space or end-of-string after the punctuation.
  const firstSentence = reason.split(/[.!?]\s|;/, 1)[0]?.trim() ?? "";

  const candidate = firstSentence.length > 0 ? firstSentence : reason.trim();
  if (candidate.length <= maxLen) return candidate;
  return `${candidate.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Build a compact audit Notes cell for aggregated employee rows. Lists each
 * unique correction type once with a short slug prefix and the original
 * amount, deduped, then capped at `maxLen`. Employers want to scan the row
 * and immediately see "what was corrected and how much" without parsing
 * prose.
 *
 *   formatNotes([{slug:"OT", amount:120.5}, {slug:"MEAL", amount:33.57}])
 *     → "OT $120.50; MEAL $33.57"
 */
export function formatNotesCell(
  entries: Array<{ slug: string; amount: number }>,
  maxLen = 180,
): string {
  // Dedupe by slug (keep first occurrence).
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const e of entries) {
    if (seen.has(e.slug)) continue;
    seen.add(e.slug);
    parts.push(`${e.slug} $${e.amount.toFixed(2)}`);
  }
  const joined = parts.join("; ");
  if (joined.length <= maxLen) return joined;
  // Truncate gracefully — keep as many entries as fit.
  let out = "";
  let count = 0;
  for (const p of parts) {
    const next = out ? `${out}; ${p}` : p;
    if (next.length > maxLen - 4) break;
    out = next;
    count += 1;
  }
  const remaining = parts.length - count;
  const suffix = remaining > 0 ? `… +${remaining} more` : "";
  // If even the first entry doesn't fit, hard truncate.
  if (!out) return `${parts[0].slice(0, maxLen - 1)}…`;
  return `${out}${suffix}`;
}

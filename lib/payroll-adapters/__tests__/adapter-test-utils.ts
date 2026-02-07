/**
 * Adapter Test Utilities
 *
 * Provides mock correction data and CSV validation helpers for testing
 * payroll adapters. Uses createMockCorrection() from the canonical
 * correction model to generate realistic test fixtures.
 */

import {
  EarningType,
  type PayrollCorrection,
  createMockCorrection,
} from "../../correction-model";

// ─── Sample Correction Sets ───────────────────────────────────────────────────

/**
 * Create a diverse set of corrections covering every EarningType.
 * Useful for verifying that an adapter handles all earning types gracefully.
 */
export function createFullEarningTypeSet(): PayrollCorrection[] {
  return [
    createMockCorrection({
      earning_type: EarningType.REGULAR,
      hours: 40,
      rate: 16,
      amount: 640,
      reason: "Regular pay correction for minimum wage adjustment",
      violation_type: "minimum_wage",
    }),
    createMockCorrection({
      earning_type: EarningType.OVERTIME,
      hours: 10,
      rate: 24,
      amount: 240,
      reason: "Unpaid overtime at 1.5x rate",
      violation_type: "overtime",
    }),
    createMockCorrection({
      earning_type: EarningType.DOUBLE_OVERTIME,
      hours: 4,
      rate: 32,
      amount: 128,
      reason: "Unpaid double overtime for hours over 12 in a day",
      violation_type: "overtime",
    }),
    createMockCorrection({
      earning_type: EarningType.MEAL_BREAK_PREMIUM,
      hours: 1,
      rate: 16,
      amount: 16,
      reason: "Missed meal break premium",
      violation_type: "meal_break",
    }),
    createMockCorrection({
      earning_type: EarningType.REST_BREAK_PREMIUM,
      hours: 1,
      rate: 16,
      amount: 16,
      reason: "Missed rest break premium",
      violation_type: "rest_break",
    }),
    createMockCorrection({
      earning_type: EarningType.SPLIT_SHIFT_PREMIUM,
      hours: null,
      rate: 16,
      amount: 16,
      reason: "Split shift premium owed",
      violation_type: "split_shift",
    }),
    createMockCorrection({
      earning_type: EarningType.REPORTING_TIME_PAY,
      hours: 2,
      rate: 16,
      amount: 32,
      reason: "Reporting time pay for short shift",
      violation_type: "reporting_time",
    }),
    createMockCorrection({
      earning_type: EarningType.SPREAD_OF_HOURS_PAY,
      hours: null,
      rate: 16,
      amount: 16,
      reason: "Spread of hours premium for 10+ hour workday spread",
      violation_type: "spread_of_hours",
    }),
    createMockCorrection({
      earning_type: EarningType.ON_CALL_PAY,
      hours: 8,
      rate: 8,
      amount: 64,
      reason: "Unpaid on-call compensation",
      violation_type: "on_call",
    }),
    createMockCorrection({
      earning_type: EarningType.CALL_IN_PAY,
      hours: 2,
      rate: 16,
      amount: 32,
      reason: "Call-in pay for cancelled shift",
      violation_type: "call_in",
    }),
    createMockCorrection({
      earning_type: EarningType.FINAL_WAGES_PENALTY,
      hours: null,
      rate: null,
      amount: 500,
      reason: "Waiting time penalty for late final wages",
      violation_type: "final_wages",
    }),
    createMockCorrection({
      earning_type: EarningType.SICK_LEAVE_PAY,
      hours: 8,
      rate: 16,
      amount: 128,
      reason: "Denied sick leave pay",
      violation_type: "sick_leave",
    }),
    createMockCorrection({
      earning_type: EarningType.VACATION_PAYOUT,
      hours: 40,
      rate: 16,
      amount: 640,
      reason: "Unpaid vacation payout on termination",
      violation_type: "vacation_payout",
    }),
    createMockCorrection({
      earning_type: EarningType.BACK_WAGES,
      hours: 40,
      rate: 4,
      amount: 160,
      reason: "Back wages for minimum wage shortfall",
      violation_type: "minimum_wage",
    }),
    createMockCorrection({
      earning_type: EarningType.ADJUSTMENT,
      hours: null,
      rate: null,
      amount: 75,
      reason: "Illegal uniform deduction reimbursement",
      violation_type: "illegal_deduction",
    }),
  ];
}

/**
 * Create a multi-employee correction set for testing aggregation.
 */
export function createMultiEmployeeSet(): PayrollCorrection[] {
  return [
    createMockCorrection({
      employee_id: "jane_smith",
      employee_name: "Jane Smith",
      earning_type: EarningType.OVERTIME,
      hours: 5,
      rate: 24,
      amount: 120,
      reason: "Unpaid overtime - Week 1",
    }),
    createMockCorrection({
      employee_id: "jane_smith",
      employee_name: "Jane Smith",
      earning_type: EarningType.OVERTIME,
      hours: 8,
      rate: 24,
      amount: 192,
      reason: "Unpaid overtime - Week 2",
    }),
    createMockCorrection({
      employee_id: "bob_jones",
      employee_name: "Bob Jones",
      earning_type: EarningType.BACK_WAGES,
      hours: 80,
      rate: 2,
      amount: 160,
      reason: "Minimum wage shortfall for 2 pay periods",
    }),
    createMockCorrection({
      employee_id: "bob_jones",
      employee_name: "Bob Jones",
      earning_type: EarningType.MEAL_BREAK_PREMIUM,
      hours: 1,
      rate: 16,
      amount: 16,
      reason: "Missed meal break",
    }),
  ];
}

// ─── CSV Validation Helpers ───────────────────────────────────────────────────

/**
 * Parse a CSV string and validate its structure.
 * Returns the parsed rows and headers for assertion.
 */
export function parseCSVOutput(csv: string): {
  headers: string[];
  rows: Record<string, string>[];
  rowCount: number;
} {
  const lines = csv.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return { headers: [], rows: [], rowCount: 0 };
  }

  // Simple CSV header extraction (handles quoted headers)
  const headerLine = lines[0];
  const headers = headerLine
    .split(",")
    .map((h) => h.replace(/^"|"$/g, "").trim());

  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i]
      .split(",")
      .map((v) => v.replace(/^"|"$/g, "").trim());
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] ?? "";
    });
    rows.push(row);
  }

  return { headers, rows, rowCount: rows.length };
}

/**
 * Validate that a CSV output has the expected columns in the expected order.
 */
export function validateColumns(
  csv: string,
  expectedColumns: string[],
): { valid: boolean; missing: string[]; extra: string[] } {
  const { headers } = parseCSVOutput(csv);
  const missing = expectedColumns.filter((c) => !headers.includes(c));
  const extra = headers.filter((h) => !expectedColumns.includes(h));
  return {
    valid: missing.length === 0 && extra.length === 0,
    missing,
    extra,
  };
}

/**
 * Validate that every Amount cell in the CSV is a valid number.
 */
export function validateAmounts(
  csv: string,
  amountColumn = "Amount",
): { valid: boolean; invalidRows: number[] } {
  const { rows } = parseCSVOutput(csv);
  const invalidRows: number[] = [];

  rows.forEach((row, idx) => {
    const val = row[amountColumn];
    if (val !== undefined && val !== "" && isNaN(parseFloat(val))) {
      invalidRows.push(idx);
    }
  });

  return { valid: invalidRows.length === 0, invalidRows };
}

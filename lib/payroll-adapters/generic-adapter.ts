/**
 * Generic Payroll Adapter
 *
 * Fallback adapter that exports corrections in a maximally descriptive format
 * with all fields from the PayrollCorrection interface. This format is
 * designed for transparency and manual import into any payroll system. It
 * serves as both a useful export and documentation of the correction data.
 */

import Papa from "papaparse";
import { EarningType, type PayrollCorrection } from "../correction-model";
import type { PayrollAdapter, AdapterMetadata } from "./types";
import {
  formatCurrency,
  formatHours,
  sanitizeEmployeeId,
  generatePayPeriodLabel,
  earningTypeToDisplayName,
} from "./utils";

// ─── Column Definitions ───────────────────────────────────────────────────────

const COLUMNS = [
  "Employee ID",
  "Employee Name",
  "Pay Type",
  "Earning Type",
  "Hours",
  "Hourly Rate",
  "Amount",
  "Pay Period",
  "Reason",
  "Violation Type",
  "Severity",
  "Law Citation",
] as const;

// ─── Human-readable earning type map ──────────────────────────────────────────

const GENERIC_EARNING_NAMES: Record<EarningType, string> = {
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

// ─── Internal row type ────────────────────────────────────────────────────────

interface GenericRow {
  "Employee ID": string;
  "Employee Name": string;
  "Pay Type": string;
  "Earning Type": string;
  Hours: string;
  "Hourly Rate": string;
  Amount: string;
  "Pay Period": string;
  Reason: string;
  "Violation Type": string;
  Severity: string;
  "Law Citation": string;
}

// ─── Adapter Implementation ───────────────────────────────────────────────────

export class GenericAdapter implements PayrollAdapter {
  name = "Generic";
  systemId = "generic" as const;

  transformCorrections(corrections: PayrollCorrection[]): string {
    if (corrections.length === 0) {
      return Papa.unparse({ fields: [...COLUMNS], data: [] });
    }

    const rows: GenericRow[] = corrections.map((c) => ({
      "Employee ID": sanitizeEmployeeId(c.employee_id),
      "Employee Name": c.employee_name,
      "Pay Type": GENERIC_EARNING_NAMES[c.earning_type],
      "Earning Type": c.earning_type,
      Hours: formatHours(c.hours),
      "Hourly Rate": c.rate !== null ? formatCurrency(c.rate) : "",
      Amount: formatCurrency(c.amount),
      "Pay Period": generatePayPeriodLabel(
        c.pay_period,
        c.pay_period_start,
        c.pay_period_end,
      ),
      Reason: c.reason,
      "Violation Type": c.violation_type,
      Severity: c.severity,
      "Law Citation": c.law_citation ?? "",
    }));

    return Papa.unparse(rows, { columns: [...COLUMNS] });
  }

  getEarningCodeMap(): Record<EarningType, string> {
    return { ...GENERIC_EARNING_NAMES };
  }

  getRequiredColumns(): string[] {
    return [...COLUMNS];
  }

  getMetadata(): AdapterMetadata {
    return {
      displayName: "Generic (All Fields)",
      description:
        "Maximally descriptive CSV export with all correction fields. Suitable for manual import into any payroll system or for audit documentation.",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

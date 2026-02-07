/**
 * Rippling Payroll Adapter
 *
 * Transforms canonical PayrollCorrection[] into Rippling's CSV import format.
 * Rippling uses earning codes with flexible custom fields — each correction
 * becomes its own row (not aggregated by employee). Supports the full range
 * of earning types via specific earning codes.
 */

import Papa from "papaparse";
import { EarningType, type PayrollCorrection } from "../correction-model";
import type { PayrollAdapter, AdapterMetadata } from "./types";
import {
  formatCurrency,
  formatHours,
  sanitizeEmployeeId,
  generatePayPeriodLabel,
} from "./utils";

// ─── Column Definitions ───────────────────────────────────────────────────────

const COLUMNS = [
  "Employee ID",
  "Employee Name",
  "Earning Code",
  "Hours",
  "Rate",
  "Amount",
  "Pay Period Start",
  "Pay Period End",
  "Description",
] as const;

// ─── Earning Code Map ─────────────────────────────────────────────────────────

const RIPPLING_EARNING_CODES: Record<EarningType, string> = {
  [EarningType.REGULAR]: "REG",
  [EarningType.OVERTIME]: "OT",
  [EarningType.DOUBLE_OVERTIME]: "DT",
  [EarningType.ADJUSTMENT]: "ADJ",
  [EarningType.MEAL_BREAK_PREMIUM]: "MEAL_PREM",
  [EarningType.SPLIT_SHIFT_PREMIUM]: "SPLIT_PREM",
  [EarningType.REST_BREAK_PREMIUM]: "REST_PREM",
  [EarningType.REPORTING_TIME_PAY]: "REPORT_PAY",
  [EarningType.SPREAD_OF_HOURS_PAY]: "SPREAD_PAY",
  [EarningType.ON_CALL_PAY]: "ONCALL",
  [EarningType.CALL_IN_PAY]: "CALLIN",
  [EarningType.FINAL_WAGES_PENALTY]: "FINAL_PEN",
  [EarningType.SICK_LEAVE_PAY]: "SICK",
  [EarningType.VACATION_PAYOUT]: "VAC",
  [EarningType.BACK_WAGES]: "BACKWAGES",
};

// ─── Internal row type ────────────────────────────────────────────────────────

interface RipplingRow {
  "Employee ID": string;
  "Employee Name": string;
  "Earning Code": string;
  Hours: string;
  Rate: string;
  Amount: string;
  "Pay Period Start": string;
  "Pay Period End": string;
  Description: string;
}

// ─── Adapter Implementation ───────────────────────────────────────────────────

export class RipplingAdapter implements PayrollAdapter {
  name = "Rippling";
  systemId = "rippling" as const;

  transformCorrections(corrections: PayrollCorrection[]): string {
    if (corrections.length === 0) {
      return Papa.unparse({ fields: [...COLUMNS], data: [] });
    }

    const rows: RipplingRow[] = corrections.map((c) => ({
      "Employee ID": sanitizeEmployeeId(c.employee_id),
      "Employee Name": c.employee_name,
      "Earning Code": RIPPLING_EARNING_CODES[c.earning_type],
      Hours: formatHours(c.hours),
      Rate: c.rate !== null ? formatCurrency(c.rate) : "",
      Amount: formatCurrency(c.amount),
      "Pay Period Start": c.pay_period_start ?? "",
      "Pay Period End": c.pay_period_end ?? "",
      Description: `[${c.violation_type}] ${c.reason}`,
    }));

    return Papa.unparse(rows, { columns: [...COLUMNS] });
  }

  getEarningCodeMap(): Record<EarningType, string> {
    return { ...RIPPLING_EARNING_CODES };
  }

  getRequiredColumns(): string[] {
    return [...COLUMNS];
  }

  getMetadata(): AdapterMetadata {
    return {
      displayName: "Rippling",
      description:
        "Rippling payroll import with earning codes. Each correction is a separate row with granular earning codes like REG, OT, DT, MEAL_PREM, etc.",
      documentationUrl: "https://help.rippling.com/s/article/payroll-import",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

/**
 * ADP Payroll Adapter
 *
 * Transforms canonical PayrollCorrection[] into ADP's batch adjustment
 * CSV format. ADP is ID-based — it prefers employee IDs over names. Each
 * correction is a separate row with an ADP earning code. Column headers
 * use no spaces (ADP convention).
 */

import Papa from "papaparse";
import { EarningType, type PayrollCorrection } from "../correction-model";
import type { PayrollAdapter, AdapterMetadata } from "./types";
import { formatCurrency, formatHours, sanitizeEmployeeId } from "./utils";

// ─── Column Definitions ───────────────────────────────────────────────────────

const COLUMNS = [
  "EmployeeID",
  "EarningCode",
  "Hours",
  "Rate",
  "Amount",
  "CheckDate",
] as const;

// ─── Earning Code Map ─────────────────────────────────────────────────────────

const ADP_EARNING_CODES: Record<EarningType, string> = {
  [EarningType.REGULAR]: "REG",
  [EarningType.OVERTIME]: "OT",
  [EarningType.DOUBLE_OVERTIME]: "OT2",
  [EarningType.ADJUSTMENT]: "MISC",
  [EarningType.MEAL_BREAK_PREMIUM]: "BONUS",
  [EarningType.SPLIT_SHIFT_PREMIUM]: "BONUS",
  [EarningType.REST_BREAK_PREMIUM]: "BONUS",
  [EarningType.REPORTING_TIME_PAY]: "MISC",
  [EarningType.SPREAD_OF_HOURS_PAY]: "MISC",
  [EarningType.ON_CALL_PAY]: "MISC",
  [EarningType.CALL_IN_PAY]: "MISC",
  [EarningType.FINAL_WAGES_PENALTY]: "MISC",
  [EarningType.SICK_LEAVE_PAY]: "MISC",
  [EarningType.VACATION_PAYOUT]: "MISC",
  [EarningType.BACK_WAGES]: "REG",
};

// ─── Internal row type ────────────────────────────────────────────────────────

interface ADPRow {
  EmployeeID: string;
  EarningCode: string;
  Hours: string;
  Rate: string;
  Amount: string;
  CheckDate: string;
}

// ─── Adapter Implementation ───────────────────────────────────────────────────

export class ADPAdapter implements PayrollAdapter {
  name = "ADP";
  systemId = "adp" as const;

  transformCorrections(corrections: PayrollCorrection[]): string {
    if (corrections.length === 0) {
      return Papa.unparse({ fields: [...COLUMNS], data: [] });
    }

    const rows: ADPRow[] = corrections.map((c) => {
      // ADP is ID-based; use employee_id if it looks like a real ID,
      // otherwise fall back to the derived name-based ID with a comment
      const empId = sanitizeEmployeeId(c.employee_id);

      return {
        EmployeeID: empId,
        EarningCode: ADP_EARNING_CODES[c.earning_type],
        Hours: formatHours(c.hours),
        Rate: c.rate !== null ? formatCurrency(c.rate) : "",
        Amount: formatCurrency(c.amount),
        CheckDate: c.pay_period_end ?? "",
      };
    });

    return Papa.unparse(rows, { columns: [...COLUMNS] });
  }

  getEarningCodeMap(): Record<EarningType, string> {
    return { ...ADP_EARNING_CODES };
  }

  getRequiredColumns(): string[] {
    return [...COLUMNS];
  }

  getMetadata(): AdapterMetadata {
    return {
      displayName: "ADP",
      description:
        "ADP batch adjustment format. Uses employee IDs and ADP earning codes (REG, OT, OT2, MISC, BONUS). No spaces in column headers.",
      documentationUrl:
        "https://www.adp.com/resources/articles-and-insights.aspx",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

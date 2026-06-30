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
import { formatCurrency, formatHours, sanitizeEmployeeId, summarizeReasonForCsv } from "./utils";

// ─── Column Definitions ───────────────────────────────────────────────────────

const COLUMNS = [
  "EmployeeID",
  "EarningCode",
  "Hours",
  "Rate",
  "Amount",
  "CheckDate",
  "Memo",
] as const;

// ─── Earning Code Map ─────────────────────────────────────────────────────────

// ADP Workforce Now standard earning codes. These are the short codes ADP
// ships with; an employer with custom code setup may need to remap, but these
// are the correct defaults (REG/OVT/DT) rather than invented "_ADJ" suffixes.
const ADP_EARNING_CODES: Record<EarningType, string> = {
  [EarningType.REGULAR]: "REG",
  [EarningType.OVERTIME]: "OVT",
  [EarningType.DOUBLE_OVERTIME]: "DT",
  [EarningType.ADJUSTMENT]: "BAK",
  [EarningType.MEAL_BREAK_PREMIUM]: "MPREM",
  [EarningType.SPLIT_SHIFT_PREMIUM]: "SPREM",
  [EarningType.REST_BREAK_PREMIUM]: "RPREM",
  [EarningType.REPORTING_TIME_PAY]: "WAIT",
  [EarningType.SPREAD_OF_HOURS_PAY]: "MISC",
  [EarningType.ON_CALL_PAY]: "MISC",
  [EarningType.CALL_IN_PAY]: "MISC",
  [EarningType.FINAL_WAGES_PENALTY]: "WAIT",
  [EarningType.SICK_LEAVE_PAY]: "SIC",
  [EarningType.VACATION_PAYOUT]: "VAC",
  [EarningType.BACK_WAGES]: "BAK",
};

// ─── Internal row type ────────────────────────────────────────────────────────

interface ADPRow {
  EmployeeID: string;
  EarningCode: string;
  Hours: string;
  Rate: string;
  Amount: string;
  CheckDate: string;
  Memo: string;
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
      
      // Default CheckDate to today's date if not provided in the pay run
      const today = new Date().toISOString().split("T")[0];
      const checkDate = c.pay_period_end || today;

      return {
        EmployeeID: empId,
        EarningCode: ADP_EARNING_CODES[c.earning_type] || "MISC",
        Hours: formatHours(c.hours),
        Rate: c.rate !== null ? formatCurrency(c.rate) : "",
        Amount: formatCurrency(c.amount),
        CheckDate: checkDate,
        // Short audit memo — ADP's Memo column is read by payroll ops;
        // a 300-char violation write-up makes the row unreadable.
        // `summarizeReasonForCsv` caps at the first sentence (~80 chars).
        Memo: `Nozel: ${summarizeReasonForCsv(c.reason || c.violation_type)}`,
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
        "ADP Workforce Now batch adjustment format. Uses employee IDs, ADP standard earning codes (REG, OVT, DT, BAK, MPREM), and audit-trail memos.",
      documentationUrl:
        "https://www.adp.com/resources/articles-and-insights.aspx",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

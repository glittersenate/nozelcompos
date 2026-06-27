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
  "Memo",
] as const;

// ─── Earning Code Map ─────────────────────────────────────────────────────────

const ADP_EARNING_CODES: Record<EarningType, string> = {
  [EarningType.REGULAR]: "REG_ADJ", // Never overwrite normal REG
  [EarningType.OVERTIME]: "OT_ADJ",
  [EarningType.DOUBLE_OVERTIME]: "OT2_ADJ",
  [EarningType.ADJUSTMENT]: "BACKPAY",
  [EarningType.MEAL_BREAK_PREMIUM]: "MEAL_PREMIUM",
  [EarningType.SPLIT_SHIFT_PREMIUM]: "SPLIT_PREMIUM",
  [EarningType.REST_BREAK_PREMIUM]: "REST_PREMIUM",
  [EarningType.REPORTING_TIME_PAY]: "WAITTIME",
  [EarningType.SPREAD_OF_HOURS_PAY]: "MISC_ADJ",
  [EarningType.ON_CALL_PAY]: "MISC_ADJ",
  [EarningType.CALL_IN_PAY]: "MISC_ADJ",
  [EarningType.FINAL_WAGES_PENALTY]: "WAITTIME",
  [EarningType.SICK_LEAVE_PAY]: "SICK_ADJ",
  [EarningType.VACATION_PAYOUT]: "VAC_ADJ",
  [EarningType.BACK_WAGES]: "BACKPAY",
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
        EarningCode: ADP_EARNING_CODES[c.earning_type] || "MISC_ADJ",
        Hours: formatHours(c.hours),
        Rate: c.rate !== null ? formatCurrency(c.rate) : "",
        Amount: formatCurrency(c.amount),
        CheckDate: checkDate,
        Memo: `Nozel Compliance Adj: ${c.reason || c.violation_type}`,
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
        "ADP batch adjustment format. Uses employee IDs, specific correction earning codes (REG_ADJ, OT_ADJ, BACKPAY, MEAL_PREMIUM, REST_PREMIUM), and Audit trail Memos.",
      documentationUrl:
        "https://www.adp.com/resources/articles-and-insights.aspx",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

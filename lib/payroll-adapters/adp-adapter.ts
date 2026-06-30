/**
 * ADP Payroll Adapter
 *
 * Transforms canonical PayrollCorrection[] into ADP Workforce Now's batch
 * adjustment CSV format. ADP is ID-based — it prefers employee IDs over
 * names. One row per (employee, earning code, check date); rows are
 * aggregated so multiple internal violations that map to the same ADP
 * code collapse into a single importable row (else ADP double-pays).
 *
 * Column set follows the standard ADP batch import spec — no Memo field,
 * since corporate payroll imports don't read free text. Audit trail is
 * preserved in the chat history and preview card, not in the import file.
 */

import Papa from "papaparse";
import { EarningType, type PayrollCorrection } from "../correction-model";
import type { PayrollAdapter, AdapterMetadata } from "./types";
import {
  aggregateByPayrollCode,
  formatCurrency,
  formatHours,
  sanitizeEmployeeId,
} from "./utils";

const COLUMNS = [
  "EmployeeID",
  "EarningCode",
  "Hours",
  "Rate",
  "Amount",
  "CheckDate",
] as const;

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

interface ADPRow {
  EmployeeID: string;
  EarningCode: string;
  Hours: string;
  Rate: string;
  Amount: string;
  CheckDate: string;
}

export class ADPAdapter implements PayrollAdapter {
  name = "ADP";
  systemId = "adp" as const;

  transformCorrections(corrections: PayrollCorrection[]): string {
    if (corrections.length === 0) {
      return Papa.unparse({ fields: [...COLUMNS], data: [] });
    }

    const today = new Date().toISOString().split("T")[0];

    const aggregated = aggregateByPayrollCode(
      corrections,
      (t) => ADP_EARNING_CODES[t] || "MISC",
      (c) => c.pay_period_end || today,
    );

    const rows: ADPRow[] = aggregated.map((a) => ({
      EmployeeID: sanitizeEmployeeId(a.employee_id),
      EarningCode: a.code,
      Hours: formatHours(a.hours),
      Rate: a.rate !== null ? formatCurrency(a.rate) : "",
      Amount: formatCurrency(a.amount),
      CheckDate: a.date,
    }));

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
        "ADP Workforce Now batch adjustment format. Uses employee IDs and ADP-standard earning codes (REG, OVT, DT, BAK, MPREM, …). One row per (employee × earning code × check date); corrections that share a code are summed.",
      documentationUrl:
        "https://www.adp.com/resources/articles-and-insights.aspx",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

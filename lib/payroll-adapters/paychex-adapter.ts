/**
 * Paychex Payroll Adapter
 *
 * Transforms canonical PayrollCorrection[] into Paychex check adjustment CSV format.
 */

import Papa from "papaparse";
import { EarningType, type PayrollCorrection } from "../correction-model";
import type { PayrollAdapter, AdapterMetadata } from "./types";
import { formatCurrency, formatHours, sanitizeEmployeeId, summarizeReasonForCsv } from "./utils";

const COLUMNS = [
  "WorkerID",
  "PayComponentCode",
  "Hours",
  "Rate",
  "Amount",
  "EffectiveDate",
  "LineMemo",
] as const;

// Paychex Flex standard pay component codes. Real Paychex short codes
// (REG/OT/DBL) rather than invented "_ADJ" suffixes; premiums map to MISC
// since Paychex Flex has no dedicated CA-premium component out of the box.
const PAYCHEX_EARNING_CODES: Record<EarningType, string> = {
  [EarningType.REGULAR]: "REG",
  [EarningType.OVERTIME]: "OT",
  [EarningType.DOUBLE_OVERTIME]: "DBL",
  [EarningType.ADJUSTMENT]: "BKP",
  [EarningType.MEAL_BREAK_PREMIUM]: "MISC",
  [EarningType.SPLIT_SHIFT_PREMIUM]: "MISC",
  [EarningType.REST_BREAK_PREMIUM]: "MISC",
  [EarningType.REPORTING_TIME_PAY]: "WAIT",
  [EarningType.SPREAD_OF_HOURS_PAY]: "MISC",
  [EarningType.ON_CALL_PAY]: "MISC",
  [EarningType.CALL_IN_PAY]: "MISC",
  [EarningType.FINAL_WAGES_PENALTY]: "WAIT",
  [EarningType.SICK_LEAVE_PAY]: "SIC",
  [EarningType.VACATION_PAYOUT]: "VAC",
  [EarningType.BACK_WAGES]: "BKP",
};

interface PaychexRow {
  WorkerID: string;
  PayComponentCode: string;
  Hours: string;
  Rate: string;
  Amount: string;
  EffectiveDate: string;
  LineMemo: string;
}

export class PaychexAdapter implements PayrollAdapter {
  name = "Paychex";
  systemId = "paychex" as const;

  transformCorrections(corrections: PayrollCorrection[]): string {
    if (corrections.length === 0) {
      return Papa.unparse({ fields: [...COLUMNS], data: [] });
    }

    const rows: PaychexRow[] = corrections.map((c) => {
      const empId = sanitizeEmployeeId(c.employee_id);
      const today = new Date().toISOString().split("T")[0];
      const effectiveDate = c.pay_period_end || today;

      return {
        WorkerID: empId,
        PayComponentCode: PAYCHEX_EARNING_CODES[c.earning_type] || "MISC",
        Hours: formatHours(c.hours),
        Rate: c.rate !== null ? formatCurrency(c.rate) : "",
        Amount: formatCurrency(c.amount),
        EffectiveDate: effectiveDate,
        // Short audit line — see ADP adapter for rationale.
        LineMemo: `Nozel: ${summarizeReasonForCsv(c.reason || c.violation_type)}`,
      };
    });

    return Papa.unparse(rows, { columns: [...COLUMNS] });
  }

  getEarningCodeMap(): Record<EarningType, string> {
    return { ...PAYCHEX_EARNING_CODES };
  }

  getRequiredColumns(): string[] {
    return [...COLUMNS];
  }

  getMetadata(): AdapterMetadata {
    return {
      displayName: "Paychex",
      description:
        "Paychex Flex check adjustment format. Uses Worker IDs, Flex standard pay component codes (REG, OT, DBL, BKP), and memo fields.",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

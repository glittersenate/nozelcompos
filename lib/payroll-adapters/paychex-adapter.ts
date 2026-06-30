/**
 * Paychex Payroll Adapter
 *
 * Transforms canonical PayrollCorrection[] into Paychex Flex's batch
 * adjustment CSV. Like ADP, this is a corporate payroll processor with
 * no free-text column — column set is strictly the Flex import spec.
 *
 * Rows aggregate by (WorkerID, PayComponentCode, EffectiveDate) so two
 * internal corrections that map to the same Paychex component (e.g.
 * both ADJUSTMENT and BACK_WAGES → BKP) collapse into one row.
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
  "WorkerID",
  "PayComponentCode",
  "Hours",
  "Rate",
  "Amount",
  "EffectiveDate",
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
}

export class PaychexAdapter implements PayrollAdapter {
  name = "Paychex";
  systemId = "paychex" as const;

  transformCorrections(corrections: PayrollCorrection[]): string {
    if (corrections.length === 0) {
      return Papa.unparse({ fields: [...COLUMNS], data: [] });
    }

    const today = new Date().toISOString().split("T")[0];

    const aggregated = aggregateByPayrollCode(
      corrections,
      (t) => PAYCHEX_EARNING_CODES[t] || "MISC",
      (c) => c.pay_period_end || today,
    );

    const rows: PaychexRow[] = aggregated.map((a) => ({
      WorkerID: sanitizeEmployeeId(a.employee_id),
      PayComponentCode: a.code,
      Hours: formatHours(a.hours),
      Rate: a.rate !== null ? formatCurrency(a.rate) : "",
      Amount: formatCurrency(a.amount),
      EffectiveDate: a.date,
    }));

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
        "Paychex Flex check adjustment format. Worker IDs, Flex-standard pay component codes (REG, OT, DBL, BKP). One row per (worker × code × effective date); corrections sharing a code collapse into one summed row.",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

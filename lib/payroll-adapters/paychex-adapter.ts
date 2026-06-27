/**
 * Paychex Payroll Adapter
 *
 * Transforms canonical PayrollCorrection[] into Paychex check adjustment CSV format.
 */

import Papa from "papaparse";
import { EarningType, type PayrollCorrection } from "../correction-model";
import type { PayrollAdapter, AdapterMetadata } from "./types";
import { formatCurrency, formatHours, sanitizeEmployeeId } from "./utils";

const COLUMNS = [
  "WorkerID",
  "PayComponentCode",
  "Hours",
  "Rate",
  "Amount",
  "EffectiveDate",
  "LineMemo",
] as const;

const PAYCHEX_EARNING_CODES: Record<EarningType, string> = {
  [EarningType.REGULAR]: "REG_ADJ",
  [EarningType.OVERTIME]: "OT_ADJ",
  [EarningType.DOUBLE_OVERTIME]: "DOT_ADJ",
  [EarningType.ADJUSTMENT]: "BACKPAY",
  [EarningType.MEAL_BREAK_PREMIUM]: "MEAL_PREM",
  [EarningType.SPLIT_SHIFT_PREMIUM]: "SPLIT_PREM",
  [EarningType.REST_BREAK_PREMIUM]: "REST_PREM",
  [EarningType.REPORTING_TIME_PAY]: "WAIT_TIME",
  [EarningType.SPREAD_OF_HOURS_PAY]: "MISC_ADJ",
  [EarningType.ON_CALL_PAY]: "MISC_ADJ",
  [EarningType.CALL_IN_PAY]: "MISC_ADJ",
  [EarningType.FINAL_WAGES_PENALTY]: "WAIT_TIME",
  [EarningType.SICK_LEAVE_PAY]: "SICK_ADJ",
  [EarningType.VACATION_PAYOUT]: "VAC_ADJ",
  [EarningType.BACK_WAGES]: "BACKPAY",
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
        PayComponentCode: PAYCHEX_EARNING_CODES[c.earning_type] || "MISC_ADJ",
        Hours: formatHours(c.hours),
        Rate: c.rate !== null ? formatCurrency(c.rate) : "",
        Amount: formatCurrency(c.amount),
        EffectiveDate: effectiveDate,
        LineMemo: `Nozel Compliance Adj: ${c.reason || c.violation_type}`,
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
        "Paychex check adjustment format. Uses Worker IDs, pay component adjustment codes, and memo fields.",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

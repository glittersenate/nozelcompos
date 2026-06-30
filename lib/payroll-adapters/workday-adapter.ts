/**
 * Workday Payroll Adapter
 *
 * Transforms canonical PayrollCorrection[] into Workday's EIB (Enterprise
 * Interface Builder) batch adjustment CSV. No free-text column — Workday's
 * payroll batch import schema is columnar. Audit trail lives in chat
 * history and the preview card, not the import file.
 *
 * Rows aggregate by (Employee_ID, Earning_Code, Period_End_Date) so
 * multiple internal violations that share a tenant-configured Workday
 * code collapse into a single adjustment line.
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
  "Employee_ID",
  "Earning_Code",
  "Adjustment_Hours",
  "Adjustment_Rate",
  "Adjustment_Amount",
  "Period_End_Date",
] as const;

// NOTE: Workday earning codes are tenant-configured — every Workday customer
// defines their own earning code set. The codes below are sensible defaults
// the employer is expected to remap to their own Workday earning codes on
// import.
const WORKDAY_EARNING_CODES: Record<EarningType, string> = {
  [EarningType.REGULAR]: "REG_ADJ",
  [EarningType.OVERTIME]: "OT_ADJ",
  [EarningType.DOUBLE_OVERTIME]: "DT_ADJ",
  [EarningType.ADJUSTMENT]: "BACKPAY",
  [EarningType.MEAL_BREAK_PREMIUM]: "MEAL_PREM",
  [EarningType.SPLIT_SHIFT_PREMIUM]: "SPLIT_PREM",
  [EarningType.REST_BREAK_PREMIUM]: "REST_PREM",
  [EarningType.REPORTING_TIME_PAY]: "WAITTIME",
  [EarningType.SPREAD_OF_HOURS_PAY]: "MISC_ADJ",
  [EarningType.ON_CALL_PAY]: "MISC_ADJ",
  [EarningType.CALL_IN_PAY]: "MISC_ADJ",
  [EarningType.FINAL_WAGES_PENALTY]: "WAITTIME",
  [EarningType.SICK_LEAVE_PAY]: "SICK_ADJ",
  [EarningType.VACATION_PAYOUT]: "VAC_ADJ",
  [EarningType.BACK_WAGES]: "BACKPAY",
};

interface WorkdayRow {
  Employee_ID: string;
  Earning_Code: string;
  Adjustment_Hours: string;
  Adjustment_Rate: string;
  Adjustment_Amount: string;
  Period_End_Date: string;
}

export class WorkdayAdapter implements PayrollAdapter {
  name = "Workday";
  systemId = "workday" as const;

  transformCorrections(corrections: PayrollCorrection[]): string {
    if (corrections.length === 0) {
      return Papa.unparse({ fields: [...COLUMNS], data: [] });
    }

    const today = new Date().toISOString().split("T")[0];

    const aggregated = aggregateByPayrollCode(
      corrections,
      (t) => WORKDAY_EARNING_CODES[t] || "MISC_ADJ",
      (c) => c.pay_period_end || today,
    );

    const rows: WorkdayRow[] = aggregated.map((a) => ({
      Employee_ID: sanitizeEmployeeId(a.employee_id),
      Earning_Code: a.code,
      Adjustment_Hours: formatHours(a.hours),
      Adjustment_Rate: a.rate !== null ? formatCurrency(a.rate) : "",
      Adjustment_Amount: formatCurrency(a.amount),
      Period_End_Date: a.date,
    }));

    return Papa.unparse(rows, { columns: [...COLUMNS] });
  }

  getEarningCodeMap(): Record<EarningType, string> {
    return { ...WORKDAY_EARNING_CODES };
  }

  getRequiredColumns(): string[] {
    return [...COLUMNS];
  }

  getMetadata(): AdapterMetadata {
    return {
      displayName: "Workday",
      description:
        "Workday EIB adjustment template. Worker IDs, period-end dates, tenant-configurable earning codes (remap to your Workday setup on import). One row per (worker × code × period end).",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

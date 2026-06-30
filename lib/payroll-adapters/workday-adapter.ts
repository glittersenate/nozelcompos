/**
 * Workday Payroll Adapter
 *
 * Transforms canonical PayrollCorrection[] into Workday EOD Adjustment CSV format.
 */

import Papa from "papaparse";
import { EarningType, type PayrollCorrection } from "../correction-model";
import type { PayrollAdapter, AdapterMetadata } from "./types";
import { formatCurrency, formatHours, sanitizeEmployeeId, summarizeReasonForCsv } from "./utils";

const COLUMNS = [
  "Employee_ID",
  "Earning_Code",
  "Adjustment_Hours",
  "Adjustment_Rate",
  "Adjustment_Amount",
  "Period_End_Date",
  "Comment",
] as const;

// NOTE: Workday earning codes are tenant-configured — every Workday customer
// defines their own earning code set. The codes below are sensible defaults the
// employer is expected to remap to their own Workday earning codes on import.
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
  Comment: string;
}

export class WorkdayAdapter implements PayrollAdapter {
  name = "Workday";
  systemId = "workday" as const;

  transformCorrections(corrections: PayrollCorrection[]): string {
    if (corrections.length === 0) {
      return Papa.unparse({ fields: [...COLUMNS], data: [] });
    }

    const rows: WorkdayRow[] = corrections.map((c) => {
      const empId = sanitizeEmployeeId(c.employee_id);
      const today = new Date().toISOString().split("T")[0];
      const periodEnd = c.pay_period_end || today;

      return {
        Employee_ID: empId,
        Earning_Code: WORKDAY_EARNING_CODES[c.earning_type] || "MISC_ADJ",
        Adjustment_Hours: formatHours(c.hours),
        Adjustment_Rate: c.rate !== null ? formatCurrency(c.rate) : "",
        Adjustment_Amount: formatCurrency(c.amount),
        Period_End_Date: periodEnd,
        // Short audit Comment — Workday EIB Comment field is read by payroll ops.
        Comment: `Nozel: ${summarizeReasonForCsv(c.reason || c.violation_type)}`,
      };
    });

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
        "Workday EIB adjustment template. Uses Worker IDs, period-end dates, and tenant-configurable earning codes (remap to your Workday setup on import).",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

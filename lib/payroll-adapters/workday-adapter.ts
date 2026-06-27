/**
 * Workday Payroll Adapter
 *
 * Transforms canonical PayrollCorrection[] into Workday EOD Adjustment CSV format.
 */

import Papa from "papaparse";
import { EarningType, type PayrollCorrection } from "../correction-model";
import type { PayrollAdapter, AdapterMetadata } from "./types";
import { formatCurrency, formatHours, sanitizeEmployeeId } from "./utils";

const COLUMNS = [
  "Employee_ID",
  "Earning_Code",
  "Adjustment_Hours",
  "Adjustment_Rate",
  "Adjustment_Amount",
  "Effective_Date",
  "Comment",
] as const;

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
  Effective_Date: string;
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
      const effectiveDate = c.pay_period_end || today;

      return {
        Employee_ID: empId,
        Earning_Code: WORKDAY_EARNING_CODES[c.earning_type] || "MISC_ADJ",
        Adjustment_Hours: formatHours(c.hours),
        Adjustment_Rate: c.rate !== null ? formatCurrency(c.rate) : "",
        Adjustment_Amount: formatCurrency(c.amount),
        Effective_Date: effectiveDate,
        Comment: `Nozel Compliance Adj: ${c.reason || c.violation_type}`,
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
        "Workday EOD adjustment template. Uses Worker IDs, specific adjustment earning codes, and transaction effective dates.",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

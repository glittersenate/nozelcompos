/**
 * QuickBooks Payroll Adapter
 *
 * Transforms canonical PayrollCorrection[] into QuickBooks Payroll's CSV
 * import format. QuickBooks uses human-readable item names and a simplified
 * column set designed for small businesses. Corrections are aggregated by
 * employee and earning type, with the full reason text in a Memo column
 * for audit trail purposes. Compatible with both QB Desktop and Online.
 */

import Papa from "papaparse";
import { EarningType, type PayrollCorrection } from "../correction-model";
import type { PayrollAdapter, AdapterMetadata } from "./types";
import {
  aggregateByEmployee,
  formatCurrency,
  formatHours,
  earningTypeToDisplayName,
} from "./utils";

// ─── Column Definitions ───────────────────────────────────────────────────────

const COLUMNS = [
  "Employee",
  "Item",
  "Quantity",
  "Rate",
  "Amount",
  "Memo",
] as const;

// ─── Earning Code Map (human-readable item names) ─────────────────────────────

const QB_ITEM_NAMES: Record<EarningType, string> = {
  [EarningType.REGULAR]: "Regular Pay",
  [EarningType.OVERTIME]: "Overtime Pay",
  [EarningType.DOUBLE_OVERTIME]: "Double Overtime",
  [EarningType.ADJUSTMENT]: "Adjustment",
  [EarningType.MEAL_BREAK_PREMIUM]: "Premium Pay",
  [EarningType.SPLIT_SHIFT_PREMIUM]: "Premium Pay",
  [EarningType.REST_BREAK_PREMIUM]: "Premium Pay",
  [EarningType.REPORTING_TIME_PAY]: "Premium Pay",
  [EarningType.SPREAD_OF_HOURS_PAY]: "Premium Pay",
  [EarningType.ON_CALL_PAY]: "Premium Pay",
  [EarningType.CALL_IN_PAY]: "Premium Pay",
  [EarningType.FINAL_WAGES_PENALTY]: "Adjustment",
  [EarningType.SICK_LEAVE_PAY]: "Adjustment",
  [EarningType.VACATION_PAYOUT]: "Adjustment",
  [EarningType.BACK_WAGES]: "Adjustment",
};

// ─── Internal row type ────────────────────────────────────────────────────────

interface QuickBooksRow {
  Employee: string;
  Item: string;
  Quantity: string;
  Rate: string;
  Amount: string;
  Memo: string;
}

// ─── Adapter Implementation ───────────────────────────────────────────────────

export class QuickBooksAdapter implements PayrollAdapter {
  name = "QuickBooks";
  systemId = "quickbooks" as const;

  transformCorrections(corrections: PayrollCorrection[]): string {
    if (corrections.length === 0) {
      return Papa.unparse({ fields: [...COLUMNS], data: [] });
    }

    const aggregated = aggregateByEmployee(corrections);

    const rows: QuickBooksRow[] = aggregated.map((agg) => {
      // Build memo from all reasons for full audit trail
      const specificLabel = earningTypeToDisplayName(agg.earning_type);
      const qbItem = QB_ITEM_NAMES[agg.earning_type];
      const memo =
        qbItem !== specificLabel
          ? `[${specificLabel}] ${agg.reasons.join("; ")}`
          : agg.reasons.join("; ");

      return {
        Employee: agg.employee_name,
        Item: qbItem,
        Quantity: formatHours(agg.total_hours || null),
        Rate: agg.rate !== null ? formatCurrency(agg.rate) : "",
        Amount: formatCurrency(agg.total_amount),
        Memo: memo,
      };
    });

    return Papa.unparse(rows, { columns: [...COLUMNS] });
  }

  getEarningCodeMap(): Record<EarningType, string> {
    return { ...QB_ITEM_NAMES };
  }

  getRequiredColumns(): string[] {
    return [...COLUMNS];
  }

  getMetadata(): AdapterMetadata {
    return {
      displayName: "QuickBooks Payroll",
      description:
        "QuickBooks Desktop and Online payroll import format. Uses human-readable item names (Regular Pay, Overtime Pay, Premium Pay, Adjustment) with aggregated employee rows.",
      documentationUrl:
        "https://quickbooks.intuit.com/learn-support/en-us/payroll",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

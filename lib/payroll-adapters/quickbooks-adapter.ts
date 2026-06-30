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
  formatNotesCell,
  earningTypeToSlug,
} from "./utils";

// ─── Column Definitions ───────────────────────────────────────────────────────

// QuickBooks' payroll importer requires the exact header "Payroll Item" (not
// "Item"), and QB Desktop expects a "Class" column for cost-center allocation
// (QB Online ignores it harmlessly when blank).
const COLUMNS = [
  "Employee",
  "Payroll Item",
  "Quantity",
  "Rate",
  "Amount",
  "Class",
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
  "Payroll Item": string;
  Quantity: string;
  Rate: string;
  Amount: string;
  Class: string;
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
      const qbItem = QB_ITEM_NAMES[agg.earning_type];
      // Short audit memo — slug + amount, deduped per row. Was previously a
      // concatenation of every violation description (200+ chars each), which
      // made the Memo column unreadable in QB's importer and obscured the
      // actual correction amount on the row.
      const memo = formatNotesCell([
        { slug: earningTypeToSlug(agg.earning_type), amount: agg.total_amount },
      ]);

      return {
        Employee: agg.employee_name,
        "Payroll Item": qbItem,
        Quantity: formatHours(agg.total_hours || null),
        Rate: agg.rate !== null ? formatCurrency(agg.rate) : "",
        Amount: formatCurrency(agg.total_amount),
        Class: "",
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
        "QuickBooks Desktop and Online payroll import format. Uses the required 'Payroll Item' header plus a Class column, with human-readable item names (Regular Pay, Overtime Pay, Premium Pay, Adjustment) and aggregated employee rows.",
      documentationUrl:
        "https://quickbooks.intuit.com/learn-support/en-us/payroll",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

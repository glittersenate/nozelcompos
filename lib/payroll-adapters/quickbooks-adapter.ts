/**
 * QuickBooks Payroll Adapter
 *
 * Transforms canonical PayrollCorrection[] into QuickBooks Payroll's CSV
 * import format. QuickBooks uses human-readable item names and accepts a
 * Memo column for audit text — that Memo is a real QB importer field,
 * unlike the corporate batch imports (ADP/Paychex/Workday) which don't.
 *
 * Rows aggregate by (Employee, Payroll Item, Pay Period End). Two internal
 * violations that share the same QB Payroll Item (e.g. MEAL and SPLIT both
 * → "Premium Pay") collapse into a single QB row, matching how QB's
 * importer interprets repeated Payroll Items on one employee.
 *
 * Zero-amount rows are dropped — non-monetary violations (paystub)
 * shouldn't appear in QB's importer.
 */

import Papa from "papaparse";
import { EarningType, type PayrollCorrection } from "../correction-model";
import type { PayrollAdapter, AdapterMetadata } from "./types";
import {
  aggregateByPayrollCode,
  formatCurrency,
  formatHours,
  formatNotesCell,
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

// ─── Earning Code Map (human-readable QB Payroll Item names) ────────────────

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
  [EarningType.FINAL_WAGES_PENALTY]: "Final Wages",
  [EarningType.SICK_LEAVE_PAY]: "Sick Pay",
  [EarningType.VACATION_PAYOUT]: "Vacation Pay",
  [EarningType.BACK_WAGES]: "Back Wages",
};

// Slug for the Memo audit cell. Reuses `earningTypeToSlug` from utils via the
// aggregated `sources` field — see transformCorrections below.
const SLUG_FOR: Record<EarningType, string> = {
  [EarningType.REGULAR]: "REG",
  [EarningType.OVERTIME]: "OT",
  [EarningType.DOUBLE_OVERTIME]: "DT",
  [EarningType.ADJUSTMENT]: "ADJ",
  [EarningType.MEAL_BREAK_PREMIUM]: "MEAL",
  [EarningType.SPLIT_SHIFT_PREMIUM]: "SPLIT",
  [EarningType.REST_BREAK_PREMIUM]: "REST",
  [EarningType.REPORTING_TIME_PAY]: "REPORT",
  [EarningType.SPREAD_OF_HOURS_PAY]: "SPREAD",
  [EarningType.ON_CALL_PAY]: "ONCALL",
  [EarningType.CALL_IN_PAY]: "CALLIN",
  [EarningType.FINAL_WAGES_PENALTY]: "FINAL_WAGES",
  [EarningType.SICK_LEAVE_PAY]: "SICK",
  [EarningType.VACATION_PAYOUT]: "VAC",
  [EarningType.BACK_WAGES]: "BACKWAGES",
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

    const today = new Date().toISOString().split("T")[0];

    const aggregated = aggregateByPayrollCode(
      corrections,
      (t) => QB_ITEM_NAMES[t] || "Adjustment",
      (c) => c.pay_period_end || today,
    );

    const rows: QuickBooksRow[] = aggregated.map((agg) => {
      // Memo lists each internal earning type that rolled up into this QB
      // Payroll Item once, slug + amount. E.g. if MEAL + SPLIT both mapped to
      // "Premium Pay", we get "MEAL $X; SPLIT $Y".
      const memo = formatNotesCell(
        agg.sources.map((t) => ({
          slug: SLUG_FOR[t] ?? t,
          amount: agg.amount,
        })),
      );

      return {
        Employee: agg.employee_name,
        "Payroll Item": agg.code,
        Quantity: agg.hours !== null ? formatHours(agg.hours) : "",
        Rate: agg.rate !== null ? formatCurrency(agg.rate) : "",
        Amount: formatCurrency(agg.amount),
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
        "QuickBooks Desktop and Online payroll import format. Uses the required 'Payroll Item' header plus a Class column and a short audit Memo. Human-readable item names (Regular Pay, Overtime Pay, Premium Pay, Back Wages, …); rows collapse when multiple internal types map to the same Payroll Item.",
      documentationUrl:
        "https://quickbooks.intuit.com/learn-support/en-us/payroll",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

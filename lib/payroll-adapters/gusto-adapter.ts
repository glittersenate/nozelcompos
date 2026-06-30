/**
 * Gusto Payroll Adapter
 *
 * Transforms canonical PayrollCorrection[] into Gusto's CSV import format.
 * Gusto uses an aggregated format — one row per employee — with separate
 * columns for regular hours, overtime hours, double time, bonus, and
 * adjustments. Corrections are aggregated by employee and earning type,
 * then pivoted into the flat row structure Gusto expects.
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

// Employee ID leads the row so Gusto can match on ID when available and fall
// back to name only when it's blank — more reliable than name-only matching.
const COLUMNS = [
  "Employee ID",
  "Employee Name",
  "Regular Hours",
  "Overtime Hours",
  "Double Time Hours",
  "Hourly Rate",
  "Bonus",
  "Adjustment",
  "Notes",
] as const;

// ─── Earning Code Map ─────────────────────────────────────────────────────────

const GUSTO_EARNING_CODES: Record<EarningType, string> = {
  [EarningType.REGULAR]: "Regular Hours",
  [EarningType.OVERTIME]: "Overtime Hours",
  [EarningType.DOUBLE_OVERTIME]: "Double Time Hours",
  [EarningType.ADJUSTMENT]: "Adjustment",
  [EarningType.MEAL_BREAK_PREMIUM]: "Bonus",
  [EarningType.SPLIT_SHIFT_PREMIUM]: "Bonus",
  [EarningType.REST_BREAK_PREMIUM]: "Bonus",
  [EarningType.REPORTING_TIME_PAY]: "Bonus",
  [EarningType.SPREAD_OF_HOURS_PAY]: "Bonus",
  [EarningType.ON_CALL_PAY]: "Bonus",
  [EarningType.CALL_IN_PAY]: "Bonus",
  [EarningType.FINAL_WAGES_PENALTY]: "Adjustment",
  [EarningType.SICK_LEAVE_PAY]: "Adjustment",
  [EarningType.VACATION_PAYOUT]: "Adjustment",
  [EarningType.BACK_WAGES]: "Adjustment",
};

// ─── Internal row type ────────────────────────────────────────────────────────

interface GustoRow {
  "Employee ID": string;
  "Employee Name": string;
  "Regular Hours": string;
  "Overtime Hours": string;
  "Double Time Hours": string;
  "Hourly Rate": string;
  Bonus: string;
  Adjustment: string;
  Notes: string;
}

// ─── Adapter Implementation ───────────────────────────────────────────────────

export class GustoAdapter implements PayrollAdapter {
  name = "Gusto";
  systemId = "gusto" as const;

  transformCorrections(corrections: PayrollCorrection[]): string {
    if (corrections.length === 0) {
      return Papa.unparse({ fields: [...COLUMNS], data: [] });
    }

    // Drop $0 corrections (paystub, missing data flags) before aggregating —
    // they're non-monetary and only the employer-facing preview needs to
    // surface them. The payroll file should only carry corrections that
    // produce a real paycheck impact.
    const monetary = corrections.filter((c) => Math.round(c.amount * 100) !== 0);
    if (monetary.length === 0) {
      return Papa.unparse({ fields: [...COLUMNS], data: [] });
    }

    const aggregated = aggregateByEmployee(monetary);

    // Pivot: group all aggregated rows by employee, then build one flat row
    const byEmployee = new Map<
      string,
      {
        name: string;
        regularHours: number;
        overtimeHours: number;
        doubleTimeHours: number;
        hourlyRate: number | null;
        bonus: number;
        adjustment: number;
        notesEntries: Array<{ slug: string; amount: number }>;
      }
    >();

    for (const agg of aggregated) {
      const existing = byEmployee.get(agg.employee_id) ?? {
        name: agg.employee_name,
        regularHours: 0,
        overtimeHours: 0,
        doubleTimeHours: 0,
        hourlyRate: null,
        bonus: 0,
        adjustment: 0,
        notesEntries: [],
      };

      const gustoColumn = GUSTO_EARNING_CODES[agg.earning_type];

      switch (gustoColumn) {
        case "Regular Hours":
          existing.regularHours += agg.total_hours;
          if (agg.rate !== null) existing.hourlyRate = agg.rate;
          break;
        case "Overtime Hours":
          existing.overtimeHours += agg.total_hours;
          if (agg.rate !== null && existing.hourlyRate === null)
            existing.hourlyRate = agg.rate;
          break;
        case "Double Time Hours":
          existing.doubleTimeHours += agg.total_hours;
          if (agg.rate !== null && existing.hourlyRate === null)
            existing.hourlyRate = agg.rate;
          break;
        case "Bonus":
          existing.bonus += agg.total_amount;
          existing.notesEntries.push({
            slug: earningTypeToSlug(agg.earning_type),
            amount: agg.total_amount,
          });
          break;
        case "Adjustment":
          existing.adjustment += agg.total_amount;
          existing.notesEntries.push({
            slug: earningTypeToSlug(agg.earning_type),
            amount: agg.total_amount,
          });
          break;
      }

      byEmployee.set(agg.employee_id, existing);
    }

    // Build final rows
    const rows: GustoRow[] = [];
    for (const emp of byEmployee.values()) {
      rows.push({
        // Left blank: our corrections carry only a name-derived slug, not a
        // real Gusto employee ID. Blank lets Gusto match on Employee Name; the
        // column is present so a real ID can be dropped in (e.g. via HRIS sync).
        "Employee ID": "",
        "Employee Name": emp.name,
        "Regular Hours": formatHours(emp.regularHours || null),
        "Overtime Hours": formatHours(emp.overtimeHours || null),
        "Double Time Hours": formatHours(emp.doubleTimeHours || null),
        "Hourly Rate":
          emp.hourlyRate !== null ? formatCurrency(emp.hourlyRate) : "",
        Bonus: emp.bonus > 0 ? formatCurrency(emp.bonus) : "",
        Adjustment: emp.adjustment > 0 ? formatCurrency(emp.adjustment) : "",
        // Compact audit column — one line per earning-type slug with the
        // correction amount. Was previously a wall of full violation
        // descriptions concatenated together, which made Gusto's Notes
        // column unreadable.
        Notes: formatNotesCell(emp.notesEntries),
      });
    }

    return Papa.unparse(rows, { columns: [...COLUMNS] });
  }

  getEarningCodeMap(): Record<EarningType, string> {
    return { ...GUSTO_EARNING_CODES };
  }

  getRequiredColumns(): string[] {
    return [...COLUMNS];
  }

  getMetadata(): AdapterMetadata {
    return {
      displayName: "Gusto",
      description:
        "Gusto payroll import format with aggregated employee rows. Leads with an Employee ID column (blank → name-matched) and maps corrections to Regular Hours, Overtime Hours, Double Time, Bonus, and Adjustment columns.",
      documentationUrl: "https://support.gusto.com/article/205864507",
      supportedEarningTypes: Object.values(EarningType),
    };
  }
}

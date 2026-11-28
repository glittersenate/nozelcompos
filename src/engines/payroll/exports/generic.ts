/**
 * Generic payroll export adapter.
 *
 * The India pivot ships a single, dependency-light export format: a plain
 * UTF-8 CSV that any payroll system can import. No adapter should import
 * another engine or any frontend module; the only dependency here is the
 * canonical correction shape from the app layer.
 */

import type { PayrollCorrection } from "@/lib/correction-model";

/** Only one payroll system is supported. */
export type PayrollSystem = "generic";

/** List exposed to UI selectors. */
export const PAYROLL_SYSTEMS: readonly PayrollSystem[] = ["generic"] as const;

export const PAYROLL_SYSTEM_LABELS: Record<PayrollSystem, string> = {
  generic: "Generic CSV",
};

const CSV_HEADERS = [
  "Employee ID",
  "Employee Name",
  "Component",
  "Amount",
  "Description",
  "Period",
] as const;

/** Escape a value for a CSV cell (quotes, commas and newlines). */
function escapeCsv(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export interface PayrollAdapter {
  transformCorrections(corrections: PayrollCorrection[]): string;
}

/**
 * Minimal adapter that emits a stable, human-readable CSV.
 * Amounts are written as plain decimal numbers (no currency symbols) so the
 * file can be imported into spreadsheets and payroll tools alike.
 */
export const genericAdapter: PayrollAdapter = {
  transformCorrections(corrections: PayrollCorrection[]): string {
    const rows = corrections.map((correction) =>
      [
        correction.employee_id,
        correction.employee_name,
        correction.earning_type,
        correction.amount,
        correction.reason,
        correction.pay_period,
      ]
        .map(escapeCsv)
        .join(","),
    );

    return [CSV_HEADERS.join(","), ...rows].join("\r\n");
  },
};

/** Return whether a value is a supported payroll system id. */
export function isValidPayrollSystem(
  system?: string | null,
): system is PayrollSystem {
  return system === "generic";
}

/**
 * Resolve an adapter for a payroll system. Unsupported ids throw so callers
 * fail loudly instead of silently exporting the wrong format.
 */
export function getAdapter(system: PayrollSystem = "generic"): PayrollAdapter {
  if (!isValidPayrollSystem(system)) {
    throw new Error(`Invalid payroll system: ${system}`);
  }
  return genericAdapter;
}

/**
 * Agentic payroll engine — domain types.
 * This folder is separate from `engines/compliance` on purpose. It will own
 * payroll runs, salary computation and export formats. No cross-imports.
 */
import type { EmployeePayrollRecord } from "../compliance/types";

export interface PayrollLine {
  employee_name: string;
  gross: number;
  pfEmployee: number;
  pfEmployer: number;
  esiEmployee: number;
  esiEmployer: number;
  tds: number;
  gratuityAccrual: number;
  bonus: number;
  netPay: number;
}

export interface PayrollRun {
  period: string;
  lines: PayrollLine[];
  totalGross: number;
  totalNet: number;
  generatedAt: string;
}

export interface PayrollRunInput {
  period: string;
  employees: EmployeePayrollRecord[];
  /** Optional: skip statutory components for a given run (e.g. trial payroll). */
  skipComponents?: Array<"pf" | "esi" | "tds" | "gratuity" | "bonus">;
}

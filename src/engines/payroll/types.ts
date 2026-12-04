/**
 * Agentic payroll engine — domain types.
 * This folder is separate from `engines/compliance` on purpose. It owns payroll
 * computation, statutory cost split and export formats. Shared statutory
 * tables live in `engines/shared/statutory` and are used by both engines.
 */
import type { EmployeePayrollRecord } from "../compliance/types";
import type { TaxRegime } from "../shared/statutory/income-tax";

export interface SalaryInput {
  period: string;
  employee: {
    name: string;
    id?: string;
    state?: string;
    city?: string;
    designation?: string;
  };
  earnings: {
    basic: number;
    dearnessAllowance: number;
    houseRentAllowance: number;
    otherAllowances: number;
    overtimePay?: number;
  };
  /** New regime is the statutory default; old regime must be opted into. */
  regime?: TaxRegime;
  otherAnnualDeductions?: number;
  flags?: Partial<{
    pf: boolean;
    esi: boolean;
    professionalTax: boolean;
    gratuityAccrual: boolean;
    bonus: boolean;
  }>;
}

export interface SalaryComponentRule {
  component: string;
  citation: string;
  asOf: string;
  needsOwnerConfirmation: boolean;
}

export interface SalaryBreakdown {
  period: string;
  employeeName: string;
  employeeId?: string;
  state: string | null;
  /** True when basic/DA had to be inferred from a gross-pay-only record. */
  derivedBasic: boolean;
  earnings: {
    basic: number;
    dearnessAllowance: number;
    houseRentAllowance: number;
    otherAllowances: number;
    overtimePay: number;
    gross: number;
  };
  employeeDeductions: {
    pfEmployee: number;
    esiEmployee: number;
    tds: number;
    professionalTax: number;
    total: number;
  };
  employerCosts: {
    pfEpf: number;
    pfEps: number;
    esiEmployer: number;
    gratuityAccrual: number;
    bonus: number;
    total: number;
  };
  netPay: number;
  /** Gross + employer statutory costs. */
  totalEmployerCost: number;
  rules: SalaryComponentRule[];
}

export interface PayrollLine {
  employee_name: string;
  gross: number;
  pfEmployee: number;
  pfEmployer: number;
  esiEmployee: number;
  esiEmployer: number;
  tds: number;
  professionalTax?: number;
  gratuityAccrual: number;
  bonus: number;
  netPay: number;
  employerCost?: number;
  breakdown?: SalaryBreakdown;
}

export interface PayrollRun {
  period: string;
  lines: PayrollLine[];
  totalGross: number;
  totalNet: number;
  totalEmployerCost: number;
  generatedAt: string;
}

export interface PayrollRunInput {
  period: string;
  employees: EmployeePayrollRecord[];
  skipComponents?: Array<"pf" | "esi" | "tds" | "gratuity" | "bonus" | "professionalTax">;
  regime?: TaxRegime;
}

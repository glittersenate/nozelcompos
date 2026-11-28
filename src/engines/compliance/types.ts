/**
 * India compliance engine — domain types.
 *
 * This folder owns the India compliance domain. It must never import from
 * `engines/payroll` or from the frontend. Shared transport types live here
 * and are consumed by the app layer through `lib/compliance-analyzer.ts`.
 */

export type ViolationSeverity = "critical" | "high" | "medium" | "low";

/** Indian state or union territory name. Free-form so new jurisdictions can be added without a code change. */
export type IndianState = string;

export type ViolationType =
  | "pf_shortfall"
  | "esi_shortfall"
  | "tds_shortfall"
  | "gratuity_shortfall"
  | "bonus_shortfall"
  | "minimum_wage"
  | "working_hours"
  | "recordkeeping";

/** Canonical employee payroll record. Populated from uploaded salary sheets / CSVs. */
export interface EmployeePayrollRecord {
  employee_name: string;
  employee_id?: string;
  state?: IndianState;
  city?: string;
  /** Monthly gross salary (₹). */
  gross_pay?: number;
  basic_wage?: number;
  dearness_allowance?: number;
  house_rent_allowance?: number;
  other_allowances?: number;
  hours_worked?: number;
  days_worked?: number;
  /** Amounts actually deducted/paid, as reported in the uploaded sheet. */
  pf_deducted?: number;
  esi_deducted?: number;
  tds_deducted?: number;
  gratuity_paid?: number;
  bonus_paid?: number;
  designation?: string;
  date_of_joining?: string;
  /** Provider-specific columns preserved for audit/debug. */
  raw?: Record<string, string>;
}

export interface ComplianceViolation {
  employee_name: string;
  violation_type: ViolationType | string;
  severity: ViolationSeverity;
  description: string;
  law_citation: string | null;
  penalty_estimate: string | null;
  current_value: string | null;
  required_value: string | null;
  suggested_fix: string | null;
  due_amount: number | null;
  paid_amount: number | null;
  shortfall: number | null;
  combo_violations: string[];
}

export interface ComplianceEngineResult {
  violations: ComplianceViolation[];
  employeesAnalyzed: number;
  checkedAt: string;
}

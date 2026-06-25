// Standalone smoke test for the @react-pdf/renderer renderer.
// Run from repo root:
//   node --import tsx scripts/test-pdf-smoke.mjs
//
// This is a dev-only script — not part of the build. It bypasses
// auth and DB and feeds stub data into renderComplianceReportBuffer
// to confirm the renderer produces a valid PDF without errors.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const mod = await import(
  pathToFileURL(join(process.cwd(), "lib", "pdf-report.tsx")).href
);
const { renderComplianceReportBuffer } = mod;

const check = {
  id: "9c1f7458-3f7f-4912-a28d-07b950561a82",
  user_id: "user_1",
  file_name: "AcmeCorp-Aug-2026-Payroll.csv",
  created_at: new Date().toISOString(),
  status: "completed",
  total_employees: 248,
  compliance_score: 72,
  processing_time_seconds: 14,
  // extra fields omitted — the renderer only reads the few above
};

const violations = [
  {
    id: "v1",
    check_id: check.id,
    employee_name: "EMP-0421",
    violation_type: "overtime_unauthorized",
    severity: "high",
    description:
      "Overtime hours worked without prior authorization. " +
      "California Labor Code requires written authorization for any hours " +
      "worked beyond the standard 8-hour day or 40-hour week.",
    law_citation: "Labor Code §510(a)",
    penalty_estimate: "$612.00",
    current_value: null,
    required_value: null,
    suggested_fix:
      "1. Pull the employee's timecard for the flagged pay period.\n" +
      "2. Confirm with the manager whether the overtime was approved.\n" +
      "3. If approved retroactively, document the approval in writing.\n" +
      "4. If not approved, classify as unauthorized and adjust future shifts.",
    combo_violations: null,
    industry_context: null,
    resolved: false,
    created_at: new Date().toISOString(),
  },
  {
    id: "v2",
    check_id: check.id,
    employee_name: "EMP-0421",
    violation_type: "second_meal_premium",
    severity: "medium",
    description: "Missed second meal period premium on a shift over 10 hours.",
    law_citation: "Labor Code §226.7(c)",
    penalty_estimate: "$50.00",
    current_value: null,
    required_value: null,
    suggested_fix:
      "1. Review the shift records for the missed second meal period.\n" +
      "2. Pay one additional hour of premium wages for the missed period.\n" +
      "3. Update the meal-period tracking workflow.",
    combo_violations: null,
    industry_context: null,
    resolved: false,
    created_at: new Date().toISOString(),
  },
  {
    id: "v3",
    check_id: check.id,
    employee_name: "EMP-1208",
    violation_type: "minimum_wage_below",
    severity: "critical",
    description: "Hourly rate below San Francisco minimum wage threshold.",
    law_citation: "SF Admin Code §12R",
    penalty_estimate: "$1,420.00",
    current_value: null,
    required_value: null,
    suggested_fix:
      "1. Confirm the employee's primary work location.\n" +
      "2. Apply the SF minimum wage rate retroactively for the period.\n" +
      "3. Pay the wage differential plus any applicable waiting-time penalties.",
    combo_violations: null,
    industry_context: null,
    resolved: false,
    created_at: new Date().toISOString(),
  },
  {
    id: "v4",
    check_id: check.id,
    employee_name: "EMP-1987",
    violation_type: "paystub_itemization",
    severity: "low",
    description: "Paystub missing itemized deductions required by state law.",
    law_citation: "Labor Code §226(a)",
    penalty_estimate: null,
    current_value: null,
    required_value: null,
    suggested_fix: null,
    combo_violations: null,
    industry_context: null,
    resolved: false,
    created_at: new Date().toISOString(),
  },
];

const user = {
  id: "user_1",
  email: "hr@acme.com",
  name: "Acme HR",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const start = Date.now();
const buf = await renderComplianceReportBuffer(check, violations, user);
const elapsed = Date.now() - start;
const out = join(process.cwd(), "smoke-pdf-report.pdf");
writeFileSync(out, buf);

console.log(`OK  size=${buf.byteLength} bytes  elapsed=${elapsed}ms  out=${out}`);

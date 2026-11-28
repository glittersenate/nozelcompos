// Standalone smoke test for the @react-pdf/renderer renderer.
// Run from repo root:
//   node --import tsx scripts/test-pdf-smoke.mjs
//
// Dev-only script — bypasses auth and DB and feeds stub India payroll data
// into renderComplianceReportBuffer to confirm the renderer produces a valid PDF.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const mod = await import(
  pathToFileURL(join(process.cwd(), "src", "lib", "pdf-report.tsx")).href
);
const { renderComplianceReportBuffer } = mod;

const check = {
  id: "9c1f7458-3f7f-4912-a28d-07b950561a82",
  user_id: "user_1",
  file_name: "Acme-Nov-2026-Payroll.csv",
  created_at: new Date().toISOString(),
  total_employees: 248,
  compliance_score: 72,
  processing_time_seconds: 14,
};

const violations = [
  {
    id: "v1",
    check_id: check.id,
    employee_name: "EMP-0421",
    violation_type: "pf_shortfall",
    severity: "high",
    description:
      "Employee PF deduction is below the statutory contribution on basic + DA.",
    law_citation: "Employees' Provident Fund Scheme, 1952 — Para 26",
    penalty_estimate: "₹612.00",
    current_value: "Paid ₹1,200.00",
    required_value: "Due ₹1,812.00",
    suggested_fix:
      "1. Recalculate PF on basic + DA.\n" +
      "2. Deduct the shortfall from the next payroll.\n" +
      "3. Remit the employer share to EPFO.",
    combo_violations: null,
    industry_context: "Maharashtra",
    resolved: false,
    created_at: new Date().toISOString(),
  },
  {
    id: "v2",
    check_id: check.id,
    employee_name: "EMP-1208",
    violation_type: "minimum_wage",
    severity: "critical",
    description: "Gross wages are below the notified minimum wage for the state.",
    law_citation: "Code on Wages, 2019 — Section 3",
    penalty_estimate: "₹1,420.00 per month",
    current_value: "₹14,000.00",
    required_value: "₹15,420.00",
    suggested_fix:
      "1. Verify the employee's work location.\n" +
      "2. Apply the notified state rate.\n" +
      "3. Pay arrears for the affected period.",
    combo_violations: null,
    industry_context: "Karnataka",
    resolved: false,
    created_at: new Date().toISOString(),
  },
  {
    id: "v3",
    check_id: check.id,
    employee_name: "EMP-1987",
    violation_type: "esi_shortfall",
    severity: "medium",
    description: "ESI deduction is below the statutory employee contribution.",
    law_citation: "Employees' State Insurance Act, 1948 — Section 39",
    penalty_estimate: "₹98.00",
    current_value: null,
    required_value: null,
    suggested_fix: "Deduct the balance ESI and remit the employer share to ESIC.",
    combo_violations: null,
    industry_context: null,
    resolved: false,
    created_at: new Date().toISOString(),
  },
];

const user = {
  id: "user_1",
  email: "hr@acme.in",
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

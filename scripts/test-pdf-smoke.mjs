// Standalone smoke test for the jsPDF renderer. Run from repo root:
//   node scripts/test-pdf-smoke.mjs
//
// This is a dev-only script — not part of the build. It bypasses
// auth and DB and feeds stub data into renderComplianceReportBuffer
// to confirm the renderer produces a valid PDF without errors.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { register } from "node:module";
import { pathToFileURL } from "node:url";

// Allow .ts imports in plain Node via the existing tsx loader if
// available; otherwise fall back to the compiled output if present.
async function loadRenderer() {
  const candidates = [
    "./lib/pdf-report.ts",
    "./.next/server/lib/pdf-report.js",
  ];
  let lastErr;
  for (const p of candidates) {
    try {
      const mod = await import(pathToFileURL(join(process.cwd(), p)).href);
      return mod;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

const mod = await loadRenderer();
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
  { id: "v1", check_id: check.id, employee_name: "EMP-0421",
    violation_type: "overtime_unauthorized", severity: "high",
    description: "Overtime hours worked without prior authorization.",
    law_citation: "Labor Code §510(a)",
    penalty_estimate: "$612.00",
    current_value: null, required_value: null, suggested_fix: null,
    combo_violations: null, industry_context: null, resolved: false,
    created_at: new Date().toISOString() },
  { id: "v2", check_id: check.id, employee_name: "EMP-0421",
    violation_type: "second_meal_premium", severity: "medium",
    description: "Missed second meal period premium on a shift over 10 hours.",
    law_citation: "Labor Code §226.7(c)",
    penalty_estimate: "$50.00",
    current_value: null, required_value: null, suggested_fix: null,
    combo_violations: null, industry_context: null, resolved: false,
    created_at: new Date().toISOString() },
  { id: "v3", check_id: check.id, employee_name: "EMP-1208",
    violation_type: "minimum_wage_below", severity: "critical",
    description: "Hourly rate below San Francisco minimum wage threshold.",
    law_citation: "SF Admin Code §12R",
    penalty_estimate: "$1,420.00",
    current_value: null, required_value: null, suggested_fix: null,
    combo_violations: null, industry_context: null, resolved: false,
    created_at: new Date().toISOString() },
  { id: "v4", check_id: check.id, employee_name: "EMP-1987",
    violation_type: "paystub_itemization", severity: "low",
    description: "Paystub missing itemized deductions required by state law.",
    law_citation: "Labor Code §226(a)",
    penalty_estimate: null,
    current_value: null, required_value: null, suggested_fix: null,
    combo_violations: null, industry_context: null, resolved: false,
    created_at: new Date().toISOString() },
];

const user = {
  id: "user_1", email: "hr@acme.com", name: "Acme HR",
  created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
};

const start = Date.now();
const buf = renderComplianceReportBuffer(check, violations, user);
const elapsed = Date.now() - start;
const out = join(process.cwd(), "smoke-pdf-report.pdf");
writeFileSync(out, buf);

console.log(`OK  size=${buf.byteLength} bytes  elapsed=${elapsed}ms  out=${out}`);
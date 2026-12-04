// Deterministic payroll engine smoke test.
// Run: npx --yes tsx scripts/test-payroll-smoke.ts
import { computeSalary } from "../src/engines/payroll/compute/engine";
import { JURISDICTIONS } from "../src/engines/shared/statutory/jurisdictions";

const worker = computeSalary({
  period: "2026-12",
  employee: { name: "Asha Rao", id: "EMP-001", state: "Karnataka", city: "Bengaluru" },
  earnings: {
    basic: 40000,
    dearnessAllowance: 10000,
    houseRentAllowance: 8000,
    otherAllowances: 2000,
  },
});

const highIncome = computeSalary({
  period: "2026-12",
  employee: { name: "Rohan Mehta", id: "EMP-002", state: "Maharashtra", city: "Mumbai" },
  earnings: {
    basic: 100000,
    dearnessAllowance: 30000,
    houseRentAllowance: 15000,
    otherAllowances: 5000,
  },
});

const checks: Array<[string, number, number]> = [
  ["worker gross", worker.earnings.gross, 60000],
  ["worker PF employee", worker.employeeDeductions.pfEmployee, 6000],
  ["worker PF employer total", worker.employerCosts.pfEpf + worker.employerCosts.pfEps, 1800],
  ["worker ESI (above ceiling)", worker.employeeDeductions.esiEmployee, 0],
  ["worker professional tax KA", worker.employeeDeductions.professionalTax, 200],
  // New regime: taxable 6.45L ≤ 12L rebate threshold → nil tax.
  ["worker TDS (87A rebate)", worker.employeeDeductions.tds, 0],
  ["worker net pay", worker.netPay, 53800],
  ["worker employer cost", worker.totalEmployerCost, 65954.3],
  ["high-income TDS > 0", highIncome.employeeDeductions.tds > 0 ? 1 : 0, 1],
  ["high-income ESI = 0", highIncome.employeeDeductions.esiEmployee, 0],
];

let failed = 0;
for (const [label, actual, expected] of checks) {
  const ok = typeof expected === "number" && Math.abs(actual - expected) < 0.01;
  if (!ok) failed++;
  console.log(`${ok ? "OK  " : "FAIL"} ${label}: ${actual} (expected ${expected})`);
}
console.log(`\nJurisdictions: ${JURISDICTIONS.length} states/UTs`);
console.log(`High-income taxable: ${highIncome.employeeDeductions.tds} TDS/month`);
if (failed) process.exitCode = 1;

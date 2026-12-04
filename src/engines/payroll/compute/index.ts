/**
 * Payroll computation entry points.
 * `computeSalary` is the pure rule engine; `runPayroll` adapts uploaded
 * employee records into salary inputs and aggregates a full run.
 */
import type { EmployeePayrollRecord } from "../../compliance/types";
import type { PayrollLine, PayrollRun, PayrollRunInput, SalaryInput } from "../types";
import { computeSalary } from "./engine";

export { computeSalary } from "./engine";

const round = (value: number) => Math.round(value * 100) / 100;

function toSalaryInput(
  employee: EmployeePayrollRecord,
  input: PayrollRunInput,
): { salary: SalaryInput; derivedBasic: boolean } {
  const gross = employee.gross_pay ?? 0;
  const statedBasic = employee.basic_wage ?? 0;
  const da = employee.dearness_allowance ?? 0;
  const hra = employee.house_rent_allowance ?? 0;
  const other = employee.other_allowances ?? 0;
  const derivedBasic = statedBasic + da === 0 && gross > 0;

  const earnings = derivedBasic
    ? { basic: round(gross * 0.5), dearnessAllowance: 0, houseRentAllowance: 0, otherAllowances: round(gross * 0.5) }
    : { basic: round(statedBasic), dearnessAllowance: round(da), houseRentAllowance: round(hra), otherAllowances: round(other) };

  const skip = new Set(input.skipComponents ?? []);
  return {
    salary: {
      period: input.period,
      employee: {
        name: employee.employee_name || "Unknown",
        id: employee.employee_id,
        state: employee.state,
        city: employee.city,
        designation: employee.designation,
      },
      earnings,
      regime: input.regime,
      flags: {
        pf: !skip.has("pf"),
        esi: !skip.has("esi"),
        professionalTax: !skip.has("professionalTax"),
        gratuityAccrual: !skip.has("gratuity"),
        bonus: !skip.has("bonus"),
      },
    },
    derivedBasic,
  };
}

export function computePayrollLine(
  employee: EmployeePayrollRecord,
  input: Pick<PayrollRunInput, "period" | "skipComponents" | "regime"> = { period: "" },
): PayrollLine {
  const { salary, derivedBasic } = toSalaryInput(employee, { ...input, period: input.period, employees: [] });
  const breakdown = computeSalary(salary);
  breakdown.derivedBasic = derivedBasic;
  return {
    employee_name: breakdown.employeeName,
    gross: breakdown.earnings.gross,
    pfEmployee: breakdown.employeeDeductions.pfEmployee,
    pfEmployer: round(breakdown.employerCosts.pfEpf + breakdown.employerCosts.pfEps),
    esiEmployee: breakdown.employeeDeductions.esiEmployee,
    esiEmployer: breakdown.employerCosts.esiEmployer,
    tds: breakdown.employeeDeductions.tds,
    professionalTax: breakdown.employeeDeductions.professionalTax,
    gratuityAccrual: breakdown.employerCosts.gratuityAccrual,
    bonus: breakdown.employerCosts.bonus,
    netPay: breakdown.netPay,
    employerCost: breakdown.employerCosts.total,
    breakdown,
  };
}

export function runPayroll(input: PayrollRunInput): PayrollRun {
  const lines = input.employees.map((employee) => computePayrollLine(employee, input));
  return {
    period: input.period,
    lines,
    totalGross: round(lines.reduce((sum, line) => sum + line.gross, 0)),
    totalNet: round(lines.reduce((sum, line) => sum + line.netPay, 0)),
    totalEmployerCost: round(
      lines.reduce((sum, line) => sum + (line.employerCost ?? 0), 0),
    ),
    generatedAt: new Date().toISOString(),
  };
}

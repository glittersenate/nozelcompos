/**
 * Payroll computation — pure functions.
 * The agent layer calls these through tools; the compliance engine is never
 * imported here. Rates are read from the compliance data module *values*
 * only through this thin adapter, keeping engine boundaries explicit.
 */
import type { PayrollLine, PayrollRun, PayrollRunInput } from "../types";
import type { EmployeePayrollRecord } from "../../compliance/types";
import { calculatePfContribution } from "../../compliance/rates/pf";
import { calculateEsiContribution } from "../../compliance/rates/esi";
import { calculateGratuityAccrual } from "../../compliance/rates/gratuity";
import { calculateMinimumBonus } from "../../compliance/rates/bonus";
import { calculateTds } from "../../compliance/rates/tds";

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computePayrollLine(
  employee: EmployeePayrollRecord,
  input: Pick<PayrollRunInput, "skipComponents"> = {},
): PayrollLine {
  const skip = new Set(input.skipComponents ?? []);
  const gross = employee.gross_pay ?? 0;
  const basicPlusDa =
    (employee.basic_wage ?? 0) + (employee.dearness_allowance ?? 0) || gross * 0.5;

  const pf = skip.has("pf")
    ? { employee: 0, employer: 0 }
    : calculatePfContribution(basicPlusDa);
  const esi = skip.has("esi") ? { employee: 0, employer: 0 } : calculateEsiContribution(gross);
  const tds = skip.has("tds") ? 0 : round(calculateTds(gross * 12) / 12);
  const gratuity = skip.has("gratuity")
    ? { monthlyAccrual: 0 }
    : calculateGratuityAccrual(basicPlusDa);
  const bonus = skip.has("bonus") ? 0 : calculateMinimumBonus(gross);

  const netPay = round(
    gross - pf.employee - esi.employee - tds - gratuity.monthlyAccrual - bonus,
  );

  return {
    employee_name: employee.employee_name || "Unknown",
    gross: round(gross),
    pfEmployee: round(pf.employee),
    pfEmployer: round(pf.employer),
    esiEmployee: round(esi.employee),
    esiEmployer: round(esi.employer),
    tds,
    gratuityAccrual: round(gratuity.monthlyAccrual),
    bonus: round(bonus),
    netPay,
  };
}

export function runPayroll(input: PayrollRunInput): PayrollRun {
  const lines = input.employees.map((employee) => computePayrollLine(employee, input));
  return {
    period: input.period,
    lines,
    totalGross: round(lines.reduce((sum, line) => sum + line.gross, 0)),
    totalNet: round(lines.reduce((sum, line) => sum + line.netPay, 0)),
    generatedAt: new Date().toISOString(),
  };
}

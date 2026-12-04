/**
 * Deterministic India payroll computation.
 *
 * No LLM, no DB, no UI. Every rule comes from `engines/shared/statutory`, and
 * each breakdown carries the citation + as-of date of the rules it used.
 */
import type { SalaryInput, SalaryBreakdown, SalaryComponentRule } from "../types";
import { calculatePf, PF_RULES } from "../../shared/statutory/provident-fund";
import { calculateEsi, ESI_RULES } from "../../shared/statutory/esi";
import { calculateTds } from "../../shared/statutory/income-tax";
import { getProfessionalTax, PROFESSIONAL_TAX_META } from "../../shared/statutory/professional-tax";
import { calculateGratuityAccrual, GRATUITY_RULES } from "../../shared/statutory/gratuity";
import { calculateMinimumBonus, BONUS_RULES } from "../../shared/statutory/bonus";
import { normalizeJurisdiction } from "../../shared/statutory/jurisdictions";

const round = (value: number) => Math.round(value * 100) / 100;

function rule(component: string, meta: {
  citation: string;
  asOf: string;
  needsOwnerConfirmation: boolean;
}): SalaryComponentRule {
  return {
    component,
    citation: meta.citation,
    asOf: meta.asOf,
    needsOwnerConfirmation: meta.needsOwnerConfirmation,
  };
}

/** Compute one employee's salary for one period. Pure and deterministic. */
export function computeSalary(input: SalaryInput): SalaryBreakdown {
  const flags = {
    pf: input.flags?.pf ?? true,
    esi: input.flags?.esi ?? true,
    professionalTax: input.flags?.professionalTax ?? true,
    gratuityAccrual: input.flags?.gratuityAccrual ?? true,
    bonus: input.flags?.bonus ?? true,
  };

  const earnings: SalaryBreakdown["earnings"] = {
    basic: round(input.earnings.basic),
    dearnessAllowance: round(input.earnings.dearnessAllowance),
    houseRentAllowance: round(input.earnings.houseRentAllowance),
    otherAllowances: round(input.earnings.otherAllowances),
    overtimePay: round(input.earnings.overtimePay ?? 0),
    gross: 0,
  };
  earnings.gross = round(
    earnings.basic + earnings.dearnessAllowance + earnings.houseRentAllowance +
      earnings.otherAllowances + earnings.overtimePay,
  );

  const state = normalizeJurisdiction(input.employee.state ?? input.employee.city ?? null);
  const pf = calculatePf(earnings.basic + earnings.dearnessAllowance, flags.pf);
  const esi = calculateEsi(earnings.gross, flags.esi);
  const tds = calculateTds(earnings.gross, input.regime ?? "new", input.otherAnnualDeductions ?? 0);
  const ptRule = flags.professionalTax ? getProfessionalTax(state) : null;
  const professionalTax = round(ptRule?.monthlyAmount ?? 0);
  const gratuity = flags.gratuityAccrual
    ? calculateGratuityAccrual(earnings.basic + earnings.dearnessAllowance)
    : 0;
  const bonus = flags.bonus
    ? calculateMinimumBonus(earnings.basic + earnings.dearnessAllowance)
    : 0;

  const employeeDeductions = {
    pfEmployee: pf.employee,
    esiEmployee: esi.employee,
    tds: tds.monthlyTds,
    professionalTax,
    total: round(pf.employee + esi.employee + tds.monthlyTds + professionalTax),
  };
  const employerCosts = {
    pfEpf: pf.employerEpf,
    pfEps: pf.employerEps,
    esiEmployer: esi.employer,
    gratuityAccrual: gratuity,
    bonus,
    total: round(pf.employerTotal + esi.employer + gratuity + bonus),
  };

  const rules: SalaryComponentRule[] = [
    rule("provident_fund", PF_RULES.meta),
    rule("state_insurance", ESI_RULES.meta),
    rule("income_tax", tds.regime === "new"
      ? { citation: tds.citation, asOf: "2026-12-01", needsOwnerConfirmation: true }
      : { citation: tds.citation, asOf: "2026-12-01", needsOwnerConfirmation: true }),
    rule("professional_tax", PROFESSIONAL_TAX_META),
    rule("gratuity", GRATUITY_RULES.meta),
    rule("bonus", BONUS_RULES.meta),
  ];

  return {
    period: input.period,
    employeeName: input.employee.name,
    employeeId: input.employee.id,
    state,
    derivedBasic: false,
    earnings,
    employeeDeductions,
    employerCosts,
    netPay: round(earnings.gross - employeeDeductions.total),
    totalEmployerCost: round(earnings.gross + employerCosts.total),
    rules,
  };
}

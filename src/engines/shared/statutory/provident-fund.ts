import { metadata } from "./metadata";

/**
 * Employees' Provident Fund (EPF) + Employees' Pension Scheme (EPS).
 * Statutory base: basic + dearness allowance.
 *
 * Standard structure:
 *  - Employee: 12% of PF wages.
 *  - Employer: 12% of PF wages, split EPS 8.33% + EPF 3.67%, with the EPS
 *    portion capped at the ₹15,000 wage ceiling.
 */
export const PF_RULES = {
  employeeRate: 0.12,
  employerRate: 0.12,
  /** Monthly wage ceiling for the employer share / EPS portion. */
  wageCeiling: 15000,
  epsRate: 0.0833,
  epfRate: 0.0367,
  /** Applies only to establishments covered under the EPF Act. */
  applicableByDefault: true,
  meta: metadata(
    "Employees' Provident Funds and Miscellaneous Provisions Act, 1952; EPF Scheme 1952 — Paras 26 & 29; EPS Scheme 1995 — Para 4",
    true, // confirm the wage ceiling / EPS treatment for 2026 with EPFO circulars
  ),
} as const;

export interface PfContribution {
  base: number;
  employee: number;
  employerEpf: number;
  employerEps: number;
  employerTotal: number;
  applicable: boolean;
  citation: string;
}

export function calculatePf(
  basicPlusDa: number,
  applicable: boolean = PF_RULES.applicableByDefault,
): PfContribution {
  if (!applicable) {
    return {
      base: 0, employee: 0, employerEpf: 0, employerEps: 0, employerTotal: 0,
      applicable: false, citation: PF_RULES.meta.citation,
    };
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  const employeeBase = round(basicPlusDa);
  const employerBase = round(Math.min(basicPlusDa, PF_RULES.wageCeiling));
  const employee = round(employeeBase * PF_RULES.employeeRate);
  const employerEps = round(employerBase * PF_RULES.epsRate);
  const employerEpf = round(employerBase * PF_RULES.epfRate);
  return {
    base: employeeBase,
    employee,
    employerEpf,
    employerEps,
    employerTotal: round(employerEpf + employerEps),
    applicable: true,
    citation: PF_RULES.meta.citation,
  };
}

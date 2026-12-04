import { metadata } from "./metadata";

/** Employees' State Insurance — salary ceiling and contribution rates. */
export const ESI_RULES = {
  wageCeiling: 21000,
  employeeRate: 0.0175,
  employerRate: 0.0075,
  applicableByDefault: true,
  meta: metadata(
    "Employees' State Insurance Act, 1948 — Section 39; ESI (Central) Rules, 1950",
    true, // confirm the ₹21,000 ceiling is unchanged for 2026
  ),
} as const;

export interface EsiContribution {
  employee: number;
  employer: number;
  covered: boolean;
  citation: string;
}

export function calculateEsi(
  grossWages: number,
  applicable: boolean = ESI_RULES.applicableByDefault,
): EsiContribution {
  const round = (n: number) => Math.round(n * 100) / 100;
  if (!applicable || grossWages > ESI_RULES.wageCeiling) {
    return { employee: 0, employer: 0, covered: false, citation: ESI_RULES.meta.citation };
  }
  return {
    employee: round(grossWages * ESI_RULES.employeeRate),
    employer: round(grossWages * ESI_RULES.employerRate),
    covered: true,
    citation: ESI_RULES.meta.citation,
  };
}

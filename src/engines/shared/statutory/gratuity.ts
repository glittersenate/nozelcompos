import { metadata } from "./metadata";

/** Payment of Gratuity Act, 1972 — accrual and ceiling. */
export const GRATUITY_RULES = {
  /** 15 days of wages per completed year, 26 days per month. */
  daysPerYear: 15,
  daysPerMonth: 26,
  /** Employer's monthly provision as a fraction of basic + DA. */
  monthlyAccrualRate: 0.0481,
  /** Statutory ceiling on gratuity payable. */
  ceiling: 2000000,
  minimumServiceYears: 5,
  meta: metadata("Payment of Gratuity Act, 1972 — Section 4", true),
} as const;

export function calculateGratuityAccrual(basicPlusDa: number): number {
  return Math.round(basicPlusDa * GRATUITY_RULES.monthlyAccrualRate * 100) / 100;
}

export function calculateGratuityEntitlement(
  basicPlusDa: number,
  completedYears: number,
): number {
  const multiplier =
    Math.floor(completedYears * GRATUITY_RULES.daysPerYear) /
    GRATUITY_RULES.daysPerMonth;
  return Math.min(
    Math.round(basicPlusDa * multiplier * 100) / 100,
    GRATUITY_RULES.ceiling,
  );
}

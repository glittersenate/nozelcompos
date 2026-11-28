/**
 * Gratuity — rate data and formula.
 * Act: Payment of Gratuity Act, 1972.
 *
 * Formula: (15 / 26) × last drawn monthly wages (basic + DA) × completed years.
 * Employer monthly accrual estimate ≈ 4.81% of (basic + DA).
 */

export const GRATUITY_CONFIG = {
  divisor: 26,
  daysPerYear: 15,
  monthlyAccrualRate: 0.0481,
  minimumServiceYears: 5,
  citation: "Payment of Gratuity Act, 1972 — Section 4",
};

export function calculateGratuityAccrual(basicPlusDa: number) {
  return {
    monthlyAccrual: Math.round(basicPlusDa * GRATUITY_CONFIG.monthlyAccrualRate * 100) / 100,
    citation: GRATUITY_CONFIG.citation,
  };
}

export function calculateGratuityEntitlement(basicPlusDa: number, completedYears: number) {
  const multiplier =
    Math.floor(completedYears * GRATUITY_CONFIG.daysPerYear) / GRATUITY_CONFIG.divisor;
  return Math.round(basicPlusDa * multiplier * 100) / 100;
}

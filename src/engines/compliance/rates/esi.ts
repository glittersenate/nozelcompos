/**
 * Employees' State Insurance — rate data.
 * Act: Employees' State Insurance Act, 1948.
 *
 * OWNER TASK (Nozel): confirm the current wage ceiling and contribution rates
 * from ESIC before going live. Update this file only.
 */

export const ESI_CONFIG = {
  /** Monthly wage ceiling (₹) for ESI coverage. */
  wageCeiling: 21000,
  employeeRate: 0.0175,
  employerRate: 0.0075,
  citation: "Employees' State Insurance Act, 1948 — Section 39; ESI (Central) Rules",
};

export function calculateEsiContribution(grossPay: number) {
  if (grossPay > ESI_CONFIG.wageCeiling) {
    return { employee: 0, employer: 0, covered: false, citation: ESI_CONFIG.citation };
  }
  return {
    employee: Math.round(grossPay * ESI_CONFIG.employeeRate * 100) / 100,
    employer: Math.round(grossPay * ESI_CONFIG.employerRate * 100) / 100,
    covered: true,
    citation: ESI_CONFIG.citation,
  };
}

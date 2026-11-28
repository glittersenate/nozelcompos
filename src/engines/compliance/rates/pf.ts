/**
 * Employees' Provident Fund — rate data.
 * Acts: Employees' Provident Funds and Miscellaneous Provisions Act, 1952;
 *       Employees' Provident Fund Scheme, 1952.
 *
 * OWNER TASK (Nozel): verify the current statutory rates/wage ceilings and
 * update this table when the EPFO issues a new circular. Keep the shape —
 * engines read from here and never hardcode numbers.
 */

export interface PfRateBand {
  /** Lower bound of monthly basic + DA (₹), inclusive. */
  from: number;
  /** Upper bound (₹); null means no upper bound. */
  to: number | null;
  /** Employee contribution rate as a fraction (e.g. 0.12 = 12%). */
  employeeRate: number;
  /** Employer contribution rate as a fraction. */
  employerRate: number;
  citation: string;
}

export const PF_RATES: PfRateBand[] = [
  {
    from: 0,
    to: null,
    employeeRate: 0.12,
    employerRate: 0.12,
    citation: "Employees' Provident Fund Scheme, 1952 — Para 26 & 29",
  },
];

export function getPfRate(basicPlusDa: number): PfRateBand {
  return (
    PF_RATES.find(
      (band) => basicPlusDa >= band.from && (band.to === null || basicPlusDa <= band.to),
    ) ?? PF_RATES[PF_RATES.length - 1]
  );
}

export function calculatePfContribution(basicPlusDa: number) {
  const band = getPfRate(basicPlusDa);
  return {
    employee: Math.round(basicPlusDa * band.employeeRate * 100) / 100,
    employer: Math.round(basicPlusDa * band.employerRate * 100) / 100,
    citation: band.citation,
  };
}

import { metadata } from "./metadata";

/**
 * TDS on salary under Section 192, Income Tax Act 1961.
 * FY 2026-27 / AY 2027-28. New regime is the default; old regime is optional
 * and only used when the employee explicitly declares it.
 *
 * New regime slabs (annual taxable income, ₹):
 *   0–4,00,000 nil | 4–8L 5% | 8–12L 10% | 12–16L 15%
 *   16–20L 20% | 20–24L 25% | >24L 30%
 * Rebate under Section 87A: nil tax where taxable income ≤ ₹12,00,000.
 * Standard deduction ₹75,000. Health & education cess 4%.
 */
export interface TaxSlab {
  from: number;
  to: number | null;
  rate: number;
}

export const TAX_REGIMES = {
  new: {
    slabs: [
      { from: 0, to: 400000, rate: 0 },
      { from: 400000, to: 800000, rate: 0.05 },
      { from: 800000, to: 1200000, rate: 0.1 },
      { from: 1200000, to: 1600000, rate: 0.15 },
      { from: 1600000, to: 2000000, rate: 0.2 },
      { from: 2000000, to: 2400000, rate: 0.25 },
      { from: 2400000, to: null, rate: 0.3 },
    ] as TaxSlab[],
    standardDeduction: 75000,
    rebateThreshold: 1200000,
    meta: metadata("Income Tax Act, 1961 — Section 192, slabs vide Finance Act 2025; Section 87A rebate", true),
  },
  old: {
    slabs: [
      { from: 0, to: 250000, rate: 0 },
      { from: 250000, to: 500000, rate: 0.05 },
      { from: 500000, to: 1000000, rate: 0.2 },
      { from: 1000000, to: null, rate: 0.3 },
    ] as TaxSlab[],
    standardDeduction: 50000,
    rebateThreshold: 500000,
    meta: metadata("Income Tax Act, 1961 — Section 192, old regime slabs; Section 87A rebate", true),
  },
} as const;

export type TaxRegime = keyof typeof TAX_REGIMES;

export const CESS_RATE = 0.04;

/** Simplified surcharge brackets for annual income above ₹50 lakh. */
export const SURCHARGE_BRACKETS: readonly TaxSlab[] = [
  { from: 5000000, to: 10000000, rate: 0.1 },
  { from: 10000000, to: 20000000, rate: 0.15 },
  { from: 20000000, to: 50000000, rate: 0.25 },
  { from: 50000000, to: null, rate: 0.37 },
] as const;

export interface TdsResult {
  monthlyTds: number;
  annualTax: number;
  taxableIncome: number;
  regime: TaxRegime;
  citation: string;
}

function slabTax(taxable: number, slabs: readonly TaxSlab[]): number {
  let tax = 0;
  for (const slab of slabs) {
    if (taxable <= slab.from) break;
    const upper = slab.to === null ? taxable : Math.min(taxable, slab.to);
    tax += (upper - slab.from) * slab.rate;
  }
  return tax;
}

/** Compute monthly TDS from monthly gross salary. */
export function calculateTds(
  monthlyGross: number,
  regime: TaxRegime = "new",
  otherAnnualDeductions = 0,
): TdsResult {
  const config = TAX_REGIMES[regime];
  const annualGross = monthlyGross * 12;
  const taxableIncome = Math.max(
    0,
    annualGross - config.standardDeduction - otherAnnualDeductions,
  );
  let annualTax = slabTax(taxableIncome, config.slabs);

  if (taxableIncome <= config.rebateThreshold) annualTax = 0;

  const surchargeBracket = SURCHARGE_BRACKETS.find(
    (b) => taxableIncome > b.from && (b.to === null || taxableIncome <= b.to),
  );
  annualTax += annualTax * (surchargeBracket?.rate ?? 0);
  annualTax += annualTax * CESS_RATE;

  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    monthlyTds: round(annualTax / 12),
    annualTax: round(annualTax),
    taxableIncome: round(taxableIncome),
    regime,
    citation: config.meta.citation,
  };
}

/**
 * TDS on salary — slab data.
 * Act: Income Tax Act, 1961 — Section 192.
 *
 * OWNER TASK (Nozel): this is intentionally a placeholder table. Populate it
 * with the applicable assessment-year slabs, standard deduction and cess
 * before release. Keep the shape so the engine doesn't change.
 */

export interface TdsSlab {
  from: number;
  to: number | null;
  rate: number;
}

export const TDS_CONFIG = {
  /** Standard deduction from salary income (₹). */
  standardDeduction: 0,
  slabs: [] as TdsSlab[],
  citation: "Income Tax Act, 1961 — Section 192",
};

export function calculateTds(annualSalary: number): number {
  const taxable = Math.max(0, annualSalary - TDS_CONFIG.standardDeduction);
  let tax = 0;
  for (const slab of TDS_CONFIG.slabs) {
    if (taxable <= slab.from) break;
    const upper = slab.to === null ? taxable : Math.min(taxable, slab.to);
    tax += (upper - slab.from) * slab.rate;
  }
  return Math.round(tax * 100) / 100;
}

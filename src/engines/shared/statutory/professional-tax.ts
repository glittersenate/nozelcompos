import { metadata } from "./metadata";

/**
 * Professional tax is a state (or local-body) levy. Values below are monthly
 * amounts for salaried employees. `null` means "not levied / not modelled yet".
 *
 * IMPORTANT: Tamil Nadu and West Bengal levy PT through slabs/local bodies,
 * and several states exempt women/specific designations. Treat this table as
 * a starting point and get owner sign-off before using it for filings.
 */
export interface ProfessionalTaxRule {
  state: string;
  monthlyAmount: number | null;
  note?: string;
}

export const PROFESSIONAL_TAX: readonly ProfessionalTaxRule[] = [
  { state: "Karnataka", monthlyAmount: 200 },
  { state: "Maharashtra", monthlyAmount: 200, note: "₹300 in February in some schedules — verify" },
  { state: "Delhi", monthlyAmount: null, note: "Not levied" },
  { state: "Haryana", monthlyAmount: null, note: "Not levied" },
  { state: "Uttar Pradesh", monthlyAmount: null, note: "Not levied" },
  { state: "Telangana", monthlyAmount: 200 },
  { state: "Tamil Nadu", monthlyAmount: null, note: "Local-body levy, half-yearly, designation-dependent — verify" },
  { state: "Gujarat", monthlyAmount: null, note: "Not levied / verify" },
  { state: "West Bengal", monthlyAmount: null, note: "Slab-based monthly PT — verify" },
  { state: "Rajasthan", monthlyAmount: null, note: "Not levied / verify" },
  { state: "Kerala", monthlyAmount: null, note: "Slab-based annual PT — verify" },
  { state: "Uttarakhand", monthlyAmount: null, note: "Not levied / verify" },
] as const;

export const PROFESSIONAL_TAX_META = metadata(
  "State Shops & Establishments / Professional Tax Acts and state schedules",
  true,
);

export function getProfessionalTax(state?: string | null): ProfessionalTaxRule | null {
  if (!state) return null;
  const needle = state.trim().toLowerCase();
  return (
    PROFESSIONAL_TAX.find((rule) => rule.state.toLowerCase() === needle) ?? null
  );
}

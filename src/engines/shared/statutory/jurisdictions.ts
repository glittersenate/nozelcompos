/**
 * The first 12 jurisdictions Nozel supports, with the cities in scope.
 * Deliberately small: expand only when statutory data for a new jurisdiction
 * is actually populated.
 */
export interface Jurisdiction {
  state: string;
  type: "State" | "UT";
  cities: string[];
}

export const JURISDICTIONS: readonly Jurisdiction[] = [
  { state: "Karnataka", type: "State", cities: ["Bengaluru"] },
  { state: "Maharashtra", type: "State", cities: ["Mumbai", "Pune", "Nagpur"] },
  { state: "Delhi", type: "UT", cities: ["New Delhi"] },
  { state: "Haryana", type: "State", cities: ["Gurugram", "Faridabad"] },
  { state: "Uttar Pradesh", type: "State", cities: ["Noida", "Greater Noida", "Lucknow"] },
  { state: "Telangana", type: "State", cities: ["Hyderabad"] },
  { state: "Tamil Nadu", type: "State", cities: ["Chennai", "Coimbatore"] },
  { state: "Gujarat", type: "State", cities: ["Ahmedabad", "Surat", "Vadodara"] },
  { state: "West Bengal", type: "State", cities: ["Kolkata"] },
  { state: "Rajasthan", type: "State", cities: ["Jaipur"] },
  { state: "Kerala", type: "State", cities: ["Kochi"] },
  { state: "Uttarakhand", type: "State", cities: ["Dehradun", "Roorkee"] },
] as const;

export const SUPPORTED_STATES: readonly string[] = JURISDICTIONS.map((j) => j.state);

export function getJurisdiction(state?: string | null): Jurisdiction | null {
  if (!state) return null;
  const needle = state.trim().toLowerCase();
  return (
    JURISDICTIONS.find(
      (j) =>
        j.state.toLowerCase() === needle ||
        j.cities.some((c) => c.toLowerCase() === needle),
    ) ?? null
  );
}

/** Normalize a state/city string to the canonical state name. */
export function normalizeJurisdiction(value?: string | null): string | null {
  return getJurisdiction(value)?.state ?? null;
}

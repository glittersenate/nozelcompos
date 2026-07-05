import { SupportedState } from "../types";

export interface CityWageEntry {
  rate: number;
  effectiveYear: number;
}

export const REGION_WAGES: Record<SupportedState, Record<string, CityWageEntry[]>> = {
  CA: {
    "los angeles": [
      { rate: 17.28, effectiveYear: 2025 },
      { rate: 17.87, effectiveYear: 2026 },
    ],
    "san francisco": [{ rate: 18.67, effectiveYear: 2025 }],
    "san jose": [{ rate: 17.55, effectiveYear: 2025 }],
    "emeryville": [{ rate: 19.36, effectiveYear: 2025 }],
    "berkeley": [{ rate: 18.67, effectiveYear: 2025 }],
    "santa monica": [{ rate: 17.27, effectiveYear: 2025 }],
    "pasadena": [{ rate: 17.50, effectiveYear: 2025 }],
    "long beach": [{ rate: 18.40, effectiveYear: 2025 }],
    "oakland": [{ rate: 16.52, effectiveYear: 2025 }],
    "san diego": [{ rate: 17.25, effectiveYear: 2025 }],
  },
  NY: {
    "new york city": [
      { rate: 16.0, effectiveYear: 2024 },
      { rate: 16.5, effectiveYear: 2025 },
      { rate: 17.0, effectiveYear: 2026 },
    ],
    "nyc": [
      { rate: 16.0, effectiveYear: 2024 },
      { rate: 16.5, effectiveYear: 2025 },
      { rate: 17.0, effectiveYear: 2026 },
    ],
    "long island": [
      { rate: 16.0, effectiveYear: 2024 },
      { rate: 16.5, effectiveYear: 2025 },
      { rate: 17.0, effectiveYear: 2026 },
    ],
    "westchester": [
      { rate: 16.0, effectiveYear: 2024 },
      { rate: 16.5, effectiveYear: 2025 },
      { rate: 17.0, effectiveYear: 2026 },
    ],
  },
  // Ohio has no local minimum wage ordinances.
  OH: {},
  // Pennsylvania statutorily preempts local minimum wage ordinances (Act 12 of 2006).
  PA: {},
};

export const CA_CITY_WAGES = REGION_WAGES.CA;

export function getCityMinWage(
  stateOrCity: SupportedState | string,
  cityOrYear: string | number,
  year?: number,
): number | null {
  let state: SupportedState | string;
  let city: string;
  let targetYear: number;

  if (typeof cityOrYear === "number") {
    // 2-argument signature: getCityMinWage(city, year) -> defaults state to CA
    state = "CA";
    city = stateOrCity;
    targetYear = cityOrYear;
  } else {
    // 3-argument signature: getCityMinWage(state, city, year)
    state = stateOrCity;
    city = cityOrYear;
    targetYear = year!;
  }

  const stateWages = REGION_WAGES[state as SupportedState];
  if (!stateWages) return null;

  const cleaned = city.trim().toLowerCase();
  const entries = stateWages[cleaned];
  if (!entries) return null;

  const validEntries = entries
    .filter((e) => e.effectiveYear <= targetYear)
    .sort((a, b) => b.effectiveYear - a.effectiveYear);

  return validEntries.length > 0 ? validEntries[0].rate : null;
}

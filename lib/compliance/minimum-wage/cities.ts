export interface CityWageEntry {
  rate: number;
  effectiveYear: number;
}

export const CA_CITY_WAGES: Record<string, CityWageEntry[]> = {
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
};

export function getCityMinWage(city: string, year: number): number | null {
  const cleaned = city.trim().toLowerCase();
  const entries = CA_CITY_WAGES[cleaned];
  if (!entries) return null;

  const validEntries = entries
    .filter((e) => e.effectiveYear <= year)
    .sort((a, b) => b.effectiveYear - a.effectiveYear);

  return validEntries.length > 0 ? validEntries[0].rate : null;
}

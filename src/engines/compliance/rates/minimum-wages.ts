/**
 * Minimum wages — state-wise rate data.
 * Code on Wages, 2019 + state minimum wage notifications.
 *
 * OWNER TASK (Nozel): add the states/UTs you support with their current
 * notified rates. Rates are per day unless a state notifies hourly rates.
 */

export interface MinimumWageEntry {
  state: string;
  /** Optional district / city override. */
  city?: string;
  /** Monthly wage floor (₹). */
  monthlyWage: number;
  effectiveFrom: string;
  citation: string;
}

export const MINIMUM_WAGES: MinimumWageEntry[] = [];

import { normalizeJurisdiction } from "../../shared/statutory/jurisdictions";

export function getMinimumWage(state?: string, city?: string): MinimumWageEntry | null {
  if (!state) return null;
  const normalized = (normalizeJurisdiction(state) ?? state).trim().toLowerCase();
  return (
    MINIMUM_WAGES.find(
      (entry) =>
        entry.state.trim().toLowerCase() === normalized &&
        (!city || !entry.city || entry.city.trim().toLowerCase() === city.trim().toLowerCase()),
    ) ?? null
  );
}

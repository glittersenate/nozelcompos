import { metadata } from "./metadata";

/** Payment of Bonus Act, 1965 — statutory minimum and maximum. */
export const BONUS_RULES = {
  minimumRate: 0.0833,
  maximumRate: 0.2,
  /** Wages above this monthly ceiling are excluded for bonus computation. */
  wageCeiling: 21000,
  meta: metadata("Payment of Bonus Act, 1965 — Sections 5, 6 & 10", true),
} as const;

export function calculateMinimumBonus(monthlyWages: number): number {
  const eligible = Math.min(monthlyWages, BONUS_RULES.wageCeiling);
  return Math.round(eligible * BONUS_RULES.minimumRate * 100) / 100;
}

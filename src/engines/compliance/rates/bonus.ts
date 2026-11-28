/**
 * Statutory bonus — rate data.
 * Act: Payment of Bonus Act, 1965.
 *
 * OWNER TASK (Nozel): confirm the current wage ceiling / applicability limits.
 */

export const BONUS_CONFIG = {
  minimumRate: 0.0833,
  maximumRate: 0.20,
  wageCeiling: 21000,
  citation: "Payment of Bonus Act, 1965 — Sections 5, 6 & 10",
};

export function calculateMinimumBonus(wages: number) {
  if (wages > BONUS_CONFIG.wageCeiling) return 0;
  return Math.round(wages * BONUS_CONFIG.minimumRate * 100) / 100;
}

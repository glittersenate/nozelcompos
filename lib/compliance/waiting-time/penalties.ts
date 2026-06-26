export function calculateWaitingTimePenalty(
  hourlyRate: number,
  daysLate: number,
  maxDays: number
): { penalty: number; penaltyDays: number; dailyWage: number } {
  const dailyWage = hourlyRate * 8;
  const penaltyDays = Math.max(0, Math.min(daysLate - maxDays, 30));
  const penalty = Math.round(dailyWage * penaltyDays * 100) / 100;
  return { penalty, penaltyDays, dailyWage };
}

import type { User } from "@/types/database";

// Ensure compliance score is always an integer (v2)
export function calculateComplianceScore(
  totalEmployees: number,
  uniqueEmployeesWithViolations: number,
): number {
  if (totalEmployees <= 0) return 100;
  const compliantCount = Math.max(0, totalEmployees - uniqueEmployeesWithViolations);
  const score = (compliantCount / totalEmployees) * 100;
  // Round to nearest integer to avoid database type errors
  return Math.round(Math.max(0, Math.min(100, score)));
}

export function isTrialExpired(user: User): boolean {
  if (user.subscription_status === "active") return false;

  const checksCap = user.trial_checks_used >= 3;
  const startedAt = user.trial_started_at
    ? new Date(user.trial_started_at)
    : null;
  const expiredByTime = startedAt
    ? Date.now() - startedAt.getTime() >= 7 * 24 * 60 * 60 * 1000
    : false;

  return checksCap || expiredByTime;
}

export function canUserCreateCheck(user: User): boolean {
  if (user.subscription_status === "active") return true;
  return !isTrialExpired(user);
}

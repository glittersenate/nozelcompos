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
  return false;
}

export function canUserCreateCheck(user: User): boolean {
  return true;
}

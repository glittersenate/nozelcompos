import type { ViolationSeverity } from "@/types/database";
import {
  AlertTriangle,
  AlertCircle,
  Info,
  type LucideIcon,
} from "lucide-react";

export function getSeverityColor(
  severity: ViolationSeverity,
): "destructive" | "secondary" | "outline" | "default" {
  switch (severity) {
    case "critical":
      return "destructive";
    case "high":
      return "outline";
    case "medium":
      return "outline";
    case "low":
      return "secondary";
    default:
      return "secondary";
  }
}

export function getSeverityTextColor(severity: ViolationSeverity): string {
  switch (severity) {
    case "critical":
      return "text-red-500";
    case "high":
      return "text-orange-500";
    case "medium":
      return "text-yellow-500";
    case "low":
      return "text-blue-500";
    default:
      return "text-gray-500";
  }
}

export function getSeverityIcon(severity: ViolationSeverity): LucideIcon {
  switch (severity) {
    case "critical":
      return AlertTriangle;
    case "high":
      return AlertCircle;
    case "medium":
      return Info;
    case "low":
      return Info;
    default:
      return Info;
  }
}

export function getSeverityLabel(severity: ViolationSeverity): string {
  return severity.charAt(0).toUpperCase() + severity.slice(1);
}

export function calculateComplianceRiskScore(
  severityBreakdown: Record<ViolationSeverity, number>,
): number {
  // Weighting: Each violation type contributes proportionally
  // Instead of sum, use a normalized score based on violation density
  const totalViolations =
    (severityBreakdown.critical || 0) +
    (severityBreakdown.high || 0) +
    (severityBreakdown.medium || 0) +
    (severityBreakdown.low || 0);

  if (totalViolations === 0) {
    return 0;
  }

  // Calculate weighted average severity
  const weightedScore =
    ((severityBreakdown.critical || 0) * 4 +
      (severityBreakdown.high || 0) * 3 +
      (severityBreakdown.medium || 0) * 2 +
      (severityBreakdown.low || 0) * 1) /
    totalViolations;

  // Map severity (1-4 scale) to risk score (0-100)
  // 1.0 = 10, 2.0 = 30, 3.0 = 65, 4.0 = 100
  const riskScore = (weightedScore - 1) * 30;
  const clampedScore = Math.min(100, Math.max(0, riskScore));

  return Math.round(clampedScore);
}

export function getSeverityBgColor(severity: ViolationSeverity): string {
  switch (severity) {
    case "critical":
      return "bg-red-900/30";
    case "high":
      return "bg-orange-900/30";
    case "medium":
      return "bg-yellow-900/30";
    case "low":
      return "bg-blue-900/30";
    default:
      return "bg-gray-900/30";
  }
}

export function hasWageRateViolations(violations: any[]): boolean {
  return violations.some(
    (v) =>
      v.violation_type === "minimum_wage" ||
      v.violation_type === "piece_rate_minimum_wage" ||
      v.violation_type === "commission_below_minimum",
  );
}

/**
 * App-layer wrapper around the India compliance engine.
 *
 * All domain rules live in `@/engines/compliance`. This module only owns
 * application concerns: DB progress/violation persistence, caching, pattern
 * learning and webhook delivery.
 */
import {
  analyzeEmployee,
  type ComplianceViolation,
  type EmployeePayrollRecord,
} from "@/engines/compliance";
import {
  getComplianceCheck,
  updateComplianceCheck,
  createViolations,
  setCachedAnalysis,
} from "./db/queries";
import {
  detectPattern,
  getHighConfidencePatterns,
  checkPatternMatch,
  generatePatternSignature,
  updatePatternAccuracy,
} from "./pattern-detector";
import type { EmployeeRecord } from "./csv-parser";
import type { ViolationInsert, ViolationSeverity } from "@/types/database";
import { calculateComplianceScore } from "./db/utils";
import { calculateComplianceRiskScore } from "./severity-utils";
import { sendWebhookWithRetry } from "@/lib/webhook-sender";
import type { WebhookPayload } from "@/types/api";
import crypto from "crypto";

export interface ViolationResult {
  employee_name: string;
  violation_type: string;
  severity: "critical" | "high" | "medium" | "low";
  description: string;
  law_citation: string | null;
  penalty_estimate: string | null;
  current_value: string | null;
  required_value: string | null;
  suggested_fix: string | null;
  combo_violations: string[];
  industry_context: string | null;
  detected_loopholes: string[];
}

export interface EmployeeAnalysisMetadata {
  usedAI: boolean;
  confidenceScore: number;
}

export interface EmployeeAnalysisResult {
  violations: ViolationResult[];
  metadata: EmployeeAnalysisMetadata;
}

export interface AnalysisResult {
  checkId: string;
  totalEmployees: number;
  analyzedEmployees?: number;
  skippedEmployees?: number;
  violationsFound: number;
  complianceScore: number;
  processingTimeSeconds: number;
  cacheMetrics?: CacheMetrics;
}

export interface CacheMetrics {
  cacheHits: number;
  cacheMisses: number;
  cacheHitRate: number;
  totalLookups: number;
  highConfidenceCacheHits: number;
  lowConfidenceCacheMisses: number;
  sequentialRulesTime: number;
  patternHits: number;
  patternMisses: number;
  patternSkippedAI: number;
}

/** Track progress update timing per check to avoid excessive DB writes. */
const progressDebounceState = new Map<
  string,
  { lastTime: number; lastPercent: number }
>();

async function updateAnalysisProgress(
  checkId: string,
  progressPercentage: number,
  currentEmployeeIndex: number,
  currentPhase: string,
  phaseDetails?: Record<string, any>,
): Promise<void> {
  try {
    const now = Date.now();
    if (!progressDebounceState.has(checkId)) {
      progressDebounceState.set(checkId, { lastTime: 0, lastPercent: 0 });
    }
    const state = progressDebounceState.get(checkId)!;
    const timeSinceLastUpdate = now - state.lastTime;
    const percentageChange = Math.abs(progressPercentage - state.lastPercent);
    if (timeSinceLastUpdate < 2000 && percentageChange < 5) return;

    state.lastTime = now;
    state.lastPercent = progressPercentage;

    updateComplianceCheck(checkId, {
      progress_percentage: progressPercentage,
      current_employee_index: Math.floor(currentEmployeeIndex),
      current_phase: currentPhase,
      phase_details: phaseDetails || {},
    }).catch((err) => {
      console.error(`Failed to update progress for check ${checkId}:`, err);
    });
  } catch (error) {
    console.error("Error updating progress:", error);
  }
}

async function sendProgressWebhook(
  webhookUrl: string,
  checkId: string,
  progressPercentage: number,
  currentPhase: string,
  employeesProcessed: number,
  totalEmployees: number,
  apiKeyId: string,
  apiKeySecret: string,
): Promise<void> {
  try {
    const payload: WebhookPayload = {
      event: "batch.progress",
      batch_id: checkId,
      timestamp: new Date().toISOString(),
      data: {
        total_employees: totalEmployees,
        progress_percentage: progressPercentage,
        current_phase: currentPhase,
        employees_processed: employeesProcessed,
      },
    };
    Promise.resolve()
      .then(() =>
        sendWebhookWithRetry(
          webhookUrl,
          payload,
          apiKeySecret,
          apiKeyId,
          checkId,
        ),
      )
      .catch(() => {});
  } catch (error) {
    console.error("Failed to send progress webhook:", error);
  }
}

/** Pull the India fields out of an uploaded sheet record (with legacy aliases). */
function toPayrollRecord(employee: EmployeeRecord): EmployeePayrollRecord {
  const legacy = employee as Record<string, any>;
  return {
    employee_name:
      employee.employee_name || String(legacy.name ?? "").trim() || "Unknown",
    employee_id: employee.employee_id,
    state: employee.state || legacy.location || undefined,
    city: employee.city,
    gross_pay: employee.gross_pay,
    basic_wage: employee.basic_wage,
    dearness_allowance: employee.dearness_allowance,
    house_rent_allowance: employee.house_rent_allowance,
    other_allowances: employee.other_allowances,
    hours_worked: employee.hours_worked,
    days_worked: employee.days_worked,
    pf_deducted: employee.pf_deducted,
    esi_deducted: employee.esi_deducted,
    tds_deducted: employee.tds_deducted,
    gratuity_paid: employee.gratuity_paid,
    bonus_paid: employee.bonus_paid,
    designation: employee.designation,
    date_of_joining: employee.date_of_joining,
    raw: employee.raw,
  };
}

/** Map an engine violation into the app-layer result shape. */
export function mapComplianceViolation(
  violation: ComplianceViolation,
): ViolationResult {
  return {
    employee_name: violation.employee_name,
    violation_type: violation.violation_type,
    severity: violation.severity,
    description: violation.description,
    law_citation: violation.law_citation,
    penalty_estimate: violation.penalty_estimate,
    current_value: violation.current_value,
    required_value: violation.required_value,
    suggested_fix: violation.suggested_fix,
    combo_violations: violation.combo_violations || [],
    industry_context: null,
    detected_loopholes: [],
  };
}

/**
 * Deterministic SHA-256 fingerprint of the India payroll attributes that
 * drive compliance outcomes.
 */
export function generateEmployeeFingerprint(employee: EmployeeRecord): string {
  const canonicalData = [
    (employee.employee_name || "").trim().toLowerCase(),
    (employee.employee_id || "").trim().toLowerCase(),
    (employee.state || "").trim().toLowerCase(),
    (employee.city || "").trim().toLowerCase(),
    (employee.gross_pay || 0).toFixed(2),
    (employee.basic_wage || 0).toFixed(2),
    (employee.dearness_allowance || 0).toFixed(2),
    (employee.house_rent_allowance || 0).toFixed(2),
    (employee.other_allowances || 0).toFixed(2),
    (employee.hours_worked || 0).toFixed(2),
    (employee.days_worked || 0).toFixed(2),
    (employee.pf_deducted || 0).toFixed(2),
    (employee.esi_deducted || 0).toFixed(2),
    (employee.tds_deducted || 0).toFixed(2),
    (employee.gratuity_paid || 0).toFixed(2),
    (employee.bonus_paid || 0).toFixed(2),
    String(employee.classification || "").trim().toLowerCase(),
    String(employee.pay_type || "").trim().toLowerCase(),
  ].join("|");

  return crypto.createHash("sha256").update(canonicalData).digest("hex");
}

export async function analyzeSingleEmployee(
  employee: EmployeeRecord,
  _userId: string,
): Promise<EmployeeAnalysisResult> {
  try {
    const violations = analyzeEmployee(toPayrollRecord(employee)).map(
      mapComplianceViolation,
    );
    return {
      violations,
      metadata: {
        usedAI: false,
        confidenceScore: violations.length === 0 ? 100 : 98,
      },
    };
  } catch (error) {
    console.error(
      `Failed to analyze employee ${employee.employee_name}:`,
      error,
    );
    return { violations: [], metadata: { usedAI: false, confidenceScore: 95 } };
  }
}

export async function analyzePayrollCompliance(
  checkId: string,
  userId: string,
  webhookUrl?: string,
  apiKeyId?: string,
  apiKeySecret?: string,
): Promise<AnalysisResult> {
  const startTime = Date.now();
  let lastWebhookMilestone = 0;

  const cacheMetrics: CacheMetrics = {
    cacheHits: 0,
    cacheMisses: 0,
    cacheHitRate: 0,
    totalLookups: 0,
    highConfidenceCacheHits: 0,
    lowConfidenceCacheMisses: 0,
    sequentialRulesTime: 0,
    patternHits: 0,
    patternMisses: 0,
    patternSkippedAI: 0,
  };

  const check = await getComplianceCheck(checkId, userId);
  if (!check) throw new Error("Compliance check not found or access denied");
  if (!check.raw_data) throw new Error("No employee data found in compliance check");

  const employees: EmployeeRecord[] = Array.isArray(check.raw_data)
    ? (check.raw_data as EmployeeRecord[])
    : [];
  if (employees.length === 0) {
    throw new Error("No valid employee records to analyze");
  }

  const highConfidencePatterns = await getHighConfidencePatterns(userId);
  await updateAnalysisProgress(checkId, 5, 0, "initializing", {
    patterns_loaded: highConfidencePatterns.size,
  });

  const allViolations: ViolationResult[] = [];
  const patternPredictions = new Map<string, string[]>();
  const progressEvents: Array<{
    event: string;
    timestamp: string;
    details?: string;
  }> = [];
  const analyzedEmployees: Array<{
    employee: EmployeeRecord;
    violations: ViolationResult[];
  }> = [];

  if (webhookUrl && apiKeyId && apiKeySecret && lastWebhookMilestone < 25) {
    lastWebhookMilestone = 25;
    sendProgressWebhook(
      webhookUrl,
      checkId,
      25,
      "rules_analysis",
      0,
      employees.length,
      apiKeyId,
      apiKeySecret,
    ).catch((err) => console.error("Failed to send 25% milestone webhook:", err));
  }

  const rulesPhaseStart = Date.now();

  for (let index = 0; index < employees.length; index++) {
    const employee = employees[index];
    const employeeName = employee.employee_name || "Unknown";

    if (
      index % 10 === 0 ||
      index === employees.length - 1
    ) {
      const progressPercentage = 5 + (index / employees.length) * 85;
      await updateAnalysisProgress(
        checkId,
        Math.floor(progressPercentage),
        index,
        "rules_analysis",
        {
          total_employees: employees.length,
          pattern_hits: cacheMetrics.patternHits,
        },
      );
    }

    try {
      const fingerprint = generateEmployeeFingerprint(employee);
      cacheMetrics.totalLookups++;
      cacheMetrics.cacheMisses++;

      const { signatureString } = generatePatternSignature(employee);
      const patternMatch = checkPatternMatch(employee, highConfidencePatterns);
      if (patternMatch) {
        cacheMetrics.patternHits++;
        cacheMetrics.patternSkippedAI++;
        patternPredictions.set(signatureString, patternMatch.violationTypes);
      } else {
        cacheMetrics.patternMisses++;
      }

      const violations = analyzeEmployee(toPayrollRecord(employee)).map(
        mapComplianceViolation,
      );
      cacheMetrics.lowConfidenceCacheMisses++;
      allViolations.push(...violations);
      analyzedEmployees.push({ employee, violations });

      progressEvents.push({
        event: "employee_analyzed",
        timestamp: new Date().toISOString(),
        details: employeeName,
      });
    } catch (error) {
      console.error(`Error analyzing employee ${employeeName}:`, error);
      progressEvents.push({
        event: "employee_analyzed",
        timestamp: new Date().toISOString(),
        details: `${employeeName} (error)`,
      });
    }
  }

  cacheMetrics.sequentialRulesTime = Date.now() - rulesPhaseStart;

  if (webhookUrl && apiKeyId && apiKeySecret && lastWebhookMilestone < 50) {
    lastWebhookMilestone = 50;
    sendProgressWebhook(
      webhookUrl,
      checkId,
      50,
      "rules_analysis",
      employees.length,
      employees.length,
      apiKeyId,
      apiKeySecret,
    ).catch((err) => console.error("Failed to send 50% milestone webhook:", err));
  }

  // Persist analysis cache entries in one batch.
  const cachePromises = analyzedEmployees.map((result) =>
    setCachedAnalysis({
      user_id: userId,
      employee_fingerprint: generateEmployeeFingerprint(result.employee),
      employee_name: result.employee.employee_name || "Unknown",
      violations_detected: result.violations.length,
      violation_types: result.violations.map((v) => v.violation_type),
      violation_severities: result.violations.reduce(
        (acc, v) => {
          acc[v.violation_type] = v.severity;
          return acc;
        },
        {} as Record<string, ViolationSeverity>,
      ),
      severity_breakdown: result.violations.reduce(
        (acc, v) => {
          acc[v.severity] = (acc[v.severity] || 0) + 1;
          return acc;
        },
        { critical: 0, high: 0, medium: 0, low: 0 } as Record<string, number>,
      ),
      checked_by: "rules",
      confidence_score: result.violations.length > 0 ? 98 : 100,
      expires_at: null,
    }),
  );
  if (cachePromises.length > 0) await Promise.all(cachePromises);

  if (webhookUrl && apiKeyId && apiKeySecret && lastWebhookMilestone < 75) {
    lastWebhookMilestone = 75;
    sendProgressWebhook(
      webhookUrl,
      checkId,
      75,
      "finalizing",
      employees.length,
      employees.length,
      apiKeyId,
      apiKeySecret,
    ).catch((err) => console.error("Failed to send 75% milestone webhook:", err));
  }

  await updateAnalysisProgress(checkId, 90, employees.length, "finalizing", {
    violations_saved: allViolations.length,
  });

  // Pattern learning is auxiliary — never block the main analysis on it.
  const patternDetectionPromises = analyzedEmployees.map((result) =>
    detectPattern(userId, result.employee, result.violations),
  );
  const patternAccuracyUpdates: Promise<void>[] = [];
  for (const result of analyzedEmployees) {
    const { signatureString } = generatePatternSignature(result.employee);
    const predicted = patternPredictions.get(signatureString);
    if (predicted !== undefined) {
      patternAccuracyUpdates.push(
        updatePatternAccuracy(
          userId,
          signatureString,
          predicted,
          result.violations.map((v) => v.violation_type),
        ),
      );
    }
  }
  Promise.all(patternDetectionPromises).catch((err) =>
    console.error("Pattern detection failed:", err),
  );
  Promise.all(patternAccuracyUpdates).catch((err) =>
    console.error("Pattern accuracy update failed:", err),
  );

  if (cacheMetrics.totalLookups > 0) {
    cacheMetrics.cacheHitRate =
      (cacheMetrics.cacheHits / cacheMetrics.totalLookups) * 100;
  }

  const violationsFound = allViolations.length;
  const uniqueEmployeesWithViolations = new Set(
    allViolations.map((v) => v.employee_name),
  ).size;
  const complianceScore = Math.round(
    calculateComplianceScore(employees.length, uniqueEmployeesWithViolations),
  );
  const processingTimeSeconds = Math.round((Date.now() - startTime) / 1000);

  const severityBreakdown = allViolations.reduce(
    (acc, v) => {
      acc[v.severity] = (acc[v.severity] || 0) + 1;
      return acc;
    },
    { critical: 0, high: 0, medium: 0, low: 0 } as Record<
      ViolationSeverity,
      number
    >,
  );
  const riskScore = calculateComplianceRiskScore(severityBreakdown);

  if (allViolations.length > 0) {
    const violationInserts: ViolationInsert[] = allViolations.map((v) => ({
      check_id: checkId,
      employee_name: v.employee_name,
      violation_type: v.violation_type,
      severity: v.severity,
      description: v.description,
      law_citation: v.law_citation,
      penalty_estimate: v.penalty_estimate,
      current_value: v.current_value,
      required_value: v.required_value,
      suggested_fix: v.suggested_fix,
      combo_violations: v.combo_violations,
      industry_context: v.industry_context,
    }));
    await createViolations(violationInserts);
  }

  await updateAnalysisProgress(checkId, 95, employees.length, "finalizing", {
    violations_saved: violationsFound,
  });

  await updateComplianceCheck(checkId, {
    violations_found: violationsFound,
    compliance_score: complianceScore,
    risk_score: riskScore,
    processing_time_seconds: processingTimeSeconds,
    violations: {
      total: violationsFound,
      by_severity: severityBreakdown,
    },
  });

  progressEvents.push({
    event: "batch_completed",
    timestamp: new Date().toISOString(),
    details: `${violationsFound} violations found in ${employees.length} employees`,
  });
  await updateAnalysisProgress(checkId, 100, employees.length, "completed", {
    processing_time_seconds: processingTimeSeconds,
    violations_found: violationsFound,
    events: progressEvents.slice(-10),
  });

  if (webhookUrl && apiKeyId && apiKeySecret && lastWebhookMilestone < 100) {
    lastWebhookMilestone = 100;
    sendProgressWebhook(
      webhookUrl,
      checkId,
      100,
      "completed",
      employees.length,
      employees.length,
      apiKeyId,
      apiKeySecret,
    ).catch((err) => console.error("Failed to send 100% milestone webhook:", err));
  }

  if (webhookUrl && apiKeyId && apiKeySecret) {
    const payload: WebhookPayload = {
      event: "batch.completed",
      batch_id: checkId,
      timestamp: new Date().toISOString(),
      data: {
        total_employees: employees.length,
        analyzed_employees: employees.length,
        skipped_employees: 0,
        violations_found: violationsFound,
        compliance_score: complianceScore,
        risk_score: riskScore,
        processing_time_seconds: processingTimeSeconds,
        status: "completed",
      },
    };
    Promise.resolve()
      .then(() =>
        sendWebhookWithRetry(
          webhookUrl,
          payload,
          apiKeySecret,
          apiKeyId,
          checkId,
        ),
      )
      .catch(() => {});
  }

  return {
    checkId,
    totalEmployees: employees.length,
    analyzedEmployees: employees.length,
    skippedEmployees: 0,
    violationsFound,
    complianceScore,
    processingTimeSeconds,
    cacheMetrics,
  };
}

export async function analyzeBatchCompliance(
  checkIds: string[],
  userId: string,
): Promise<AnalysisResult[]> {
  return await Promise.all(
    checkIds.map((checkId) => analyzePayrollCompliance(checkId, userId)),
  );
}

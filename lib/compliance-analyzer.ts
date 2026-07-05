
import { isSupportedState } from "./feature-flags";
import {
  getComplianceCheck,
  updateComplianceCheck,
  createViolations,
  getCachedAnalysis,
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
import type {
  ViolationInsert,
  AnalysisCacheInsert,
  ViolationSeverity,
} from "@/types/database";
import { calculateComplianceScore } from "./db/utils";
import { calculateComplianceRiskScore } from "./severity-utils";
import { sendWebhookWithRetry } from "@/lib/webhook-sender";
import type { WebhookPayload } from "@/types/api";
import {
  detectCommonLoopholes,
  normalizeState,
  fixTemplates,
  CA_RULES,
} from "./ca-rules";
import { STATE_RULES, type SupportedState } from "./compliance/shared/citations";
import {
  MinimumWageRule,
  OvertimeRule,
  MealBreakRule,
  PaystubRule,
  WaitingTimeRule,
  ClassificationRule,
  DeductionsRule,
  SickLeaveRule,
  calculatePAGAExposure,
  type PAGAExposure,
  type ComplianceRule,
} from "./compliance";
import { getIndustryContext, getIndustryRedFlags } from "./industry-rules";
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
  paga_exposure?: PAGAExposure;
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



/**
 * Track progress update timing for debouncing (per-check state to handle concurrent batches - Comment 5)
 */
const progressDebounceState = new Map<
  string,
  { lastTime: number; lastPercent: number }
>();

/**
 * Update analysis progress with debouncing to avoid excessive DB writes.
 * Updates at most once per 2 seconds or 5% progress change.
 * Non-blocking - errors are logged but don't throw.
 */
async function updateAnalysisProgress(
  checkId: string,
  progressPercentage: number,
  currentEmployeeIndex: number,
  currentPhase: string,
  phaseDetails?: Record<string, any>,
): Promise<void> {
  try {
    const now = Date.now();

    // Get or initialize per-check debounce state (Comment 5)
    if (!progressDebounceState.has(checkId)) {
      progressDebounceState.set(checkId, { lastTime: 0, lastPercent: 0 });
    }
    const state = progressDebounceState.get(checkId)!;

    const timeSinceLastUpdate = now - state.lastTime;
    const percentageChange = Math.abs(progressPercentage - state.lastPercent);

    // Debounce: only update if 2+ seconds have passed or 5%+ progress change
    if (timeSinceLastUpdate < 2000 && percentageChange < 5) {
      return;
    }

    state.lastTime = now;
    state.lastPercent = progressPercentage;

    // Fire-and-forget progress update (Comment 6: floor current_employee_index to integer)
    updateComplianceCheck(checkId, {
      progress_percentage: progressPercentage,
      current_employee_index: Math.floor(currentEmployeeIndex),
      current_phase: currentPhase,
      phase_details: phaseDetails || {},
    }).catch((err) => {
      console.error(`Failed to update progress for check ${checkId}:`, err);
    });
  } catch (error) {
    console.error(`Error updating progress:`, error);
  }
}

/**
 * Send progress milestone webhook (25%, 50%, 75% milestones).
 * Fire-and-forget pattern - don't await, catch errors silently.
 */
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

    // Fire-and-forget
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
    console.error(`Failed to send progress webhook:`, error);
  }
}

/**
 * Generate a deterministic SHA-256 fingerprint of employee data for cache lookups.
 * Uses critical employee attributes: name, location, hours, pay, classification, pay_type, and rate.
 * Normalized to ensure consistency regardless of input formatting.
 */
export function generateEmployeeFingerprint(employee: EmployeeRecord): string {
  const canonicalData = [
    (employee.name || "").trim().toLowerCase(),
    normalizeState(employee.location || ""),
    (employee.hours_worked || 0).toFixed(2),
    (employee.gross_pay || 0).toFixed(2),
    String(employee.classification || "")
      .trim()
      .toLowerCase(),
    (employee.pay_type || "hourly").toLowerCase(),
    (employee.hourly_rate || employee.salary || 0).toFixed(2),
  ].join("|");

  return crypto.createHash("sha256").update(canonicalData).digest("hex");
}

/**
 * Calculate confidence score based on analysis method and violation pattern.
 */
function calculateConfidenceScore(
  violations: ViolationResult[],
  hasIndustryContext: boolean,
  usedAI: boolean,
): number {
  // No violations = fully compliant
  if (violations.length === 0) return 100;

  // Rule-based analysis: 98% with industry context, 95% without
  if (hasIndustryContext) return 98;
  return 95;
}

const COMPLIANCE_RULES: ComplianceRule[] = [
  MinimumWageRule,
  OvertimeRule,
  MealBreakRule,
  PaystubRule,
  WaitingTimeRule,
  ClassificationRule,
  DeductionsRule,
  SickLeaveRule,
];

export async function analyzeSingleEmployee(
  employee: EmployeeRecord,
  userId: string,
): Promise<EmployeeAnalysisResult> {
  const violations: ViolationResult[] = [];

  try {
    const state = normalizeState(employee.location || "");

    // ===== TIER 2: RULE-BASED ANALYSIS =====
    for (const rule of COMPLIANCE_RULES) {
      const ruleViolations = rule.run(employee);
      violations.push(...ruleViolations);
    }

    // Step 2: Loophole detection
    const detectedLoopholes = detectCommonLoopholes(
      employee,
      state,
      new Date().getFullYear(),
    );

    // Step 3: Industry context (pass "CA" explicitly)
    const industryContext = getIndustryContext(employee.industry || "", state);

    // Populate basic fields
    violations.forEach((v) => {
      v.combo_violations = [];
      v.industry_context = industryContext || null;
      v.detected_loopholes = detectedLoopholes;
    });

    // Step 5: Combo violation detection
    if (violations.length > 0) {
      const violationTypes = violations.map((v) => v.violation_type);
      const comboViolations: string[] = [];

      if (violations.length > 1) {
        if (
          (violationTypes.includes("misclassification") ||
            violationTypes.includes("exempt_misclassification")) &&
          violationTypes.includes("overtime")
        ) {
          comboViolations.push("misclassification_with_overtime");
        }

        if (
          violationTypes.includes("minimum_wage") &&
          violationTypes.includes("overtime")
        ) {
          comboViolations.push("wage_and_overtime_violations");
        }

        if (
          (violationTypes.includes("meal_rest_break") ||
            violationTypes.includes("meal_timing")) &&
          violationTypes.includes("overtime")
        ) {
          comboViolations.push("break_violations_with_overtime");
        }

        if (violations.length >= 3) {
          comboViolations.push("multiple_violations");
        }
      }

      if (detectedLoopholes.length > 0) {
        comboViolations.push("loophole_exploitation");
      }

      // Apply combo violations and escalate severity
      violations.forEach((v) => {
        v.combo_violations = comboViolations;
        if (comboViolations.length > 0) {
          const severityLevels = ["low", "medium", "high", "critical"];
          const currentIndex = severityLevels.indexOf(v.severity);
          const escalationLevel = comboViolations.includes(
            "loophole_exploitation",
          )
            ? 2
            : 1;
          const newIndex = Math.min(currentIndex + escalationLevel, 3);
          v.severity = severityLevels[newIndex] as
            | "critical"
            | "high"
            | "medium"
            | "low";
        }
      });
    }

    const confidenceScore = calculateConfidenceScore(
      violations,
      !!industryContext,
      false,
    );

    return {
      violations,
      metadata: {
        usedAI: false,
        confidenceScore,
      },
    };
  } catch (error) {
    console.error(`Failed to analyze employee ${employee.name}:`, error);
    return {
      violations,
      metadata: {
        usedAI: false,
        confidenceScore: 95,
      },
    };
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
  const phase1StartTime = Date.now();

  // Track webhook milestones (25%, 50%, 75%, 100%)
  let lastWebhookMilestone = 0;

  // Initialize cache metrics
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

  // Fetch compliance check from database
  const check = await getComplianceCheck(checkId, userId);

  if (!check) {
    throw new Error("Compliance check not found or access denied");
  }

  if (!check.raw_data) {
    throw new Error("No employee data found in compliance check");
  }

  // Extract employee records
  const employees: EmployeeRecord[] = Array.isArray(check.raw_data)
    ? check.raw_data
    : [];

  if (employees.length === 0) {
    throw new Error("No valid employee records to analyze");
  }

  // ===== PHASE 0: LOAD HIGH-CONFIDENCE PATTERNS =====
  const highConfidencePatterns = await getHighConfidencePatterns(userId);
  console.log(
    `[Phase 0] Loaded ${highConfidencePatterns.size} high-confidence patterns (95%+ accuracy)`,
  );

  // Update progress: initialization complete
  await updateAnalysisProgress(checkId, 5, 0, "initializing", {
    patterns_loaded: highConfidencePatterns.size,
  });

  // ===== PHASE 1: RULE-BASED ANALYSIS =====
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
    isPatternHit: boolean;
  }> = [];

  let totalEmployeesProcessed = 0;
  let analyzedStateEmployeesCount = 0;
  let skippedEmployeesCount = 0;
  const caViolations: ViolationResult[] = [];
  let caEmployeesCount = 0;

  console.log(`[Phase 1] Analyzing ${employees.length} employees...`);

  // Fire 25% milestone webhook before rule analysis starts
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
    ).catch((err) => {
      console.error("Failed to send 25% milestone webhook:", err);
    });
  }

  for (const employee of employees) {
    const employeeName = employee.name || "Unknown";

    // Validate state is supported
    const normalizedState = normalizeState(employee.location || "");
    if (!isSupportedState(normalizedState)) {
      console.log(`[Out-of-Scope] Skipping unsupported-state employee: ${employeeName} (location: ${employee.location || "UNKNOWN"}, detected: ${normalizedState})`);
      totalEmployeesProcessed++;
      skippedEmployeesCount++;
      
      progressEvents.push({
        event: "employee_skipped",
        timestamp: new Date().toISOString(),
        details: `${employeeName} (Out of Scope - unsupported-state location: ${employee.location || "UNKNOWN"}, detected: ${normalizedState})`,
      });

      if (
        totalEmployeesProcessed % 10 === 0 ||
        totalEmployeesProcessed === employees.length - 1
      ) {
        const progressPercentage =
          5 + (totalEmployeesProcessed / employees.length) * 85; // up to 90%
        await updateAnalysisProgress(
          checkId,
          Math.floor(progressPercentage),
          totalEmployeesProcessed,
          "rules_analysis",
          {
            total_employees: employees.length,
            cache_hits: cacheMetrics.cacheHits,
            pattern_hits: cacheMetrics.patternHits,
          },
        );
      }
      continue;
    }

    analyzedStateEmployeesCount++;
    if (normalizedState === "CA") {
      caEmployeesCount++;
    }

    try {
      const fingerprint = generateEmployeeFingerprint(employee);
      cacheMetrics.totalLookups++;

      // Progress reporting
      if (
        totalEmployeesProcessed % 10 === 0 ||
        totalEmployeesProcessed === employees.length - 1
      ) {
        const progressPercentage =
          5 + (totalEmployeesProcessed / employees.length) * 85; // up to 90%
        await updateAnalysisProgress(
          checkId,
          Math.floor(progressPercentage),
          totalEmployeesProcessed,
          "rules_analysis",
          {
            total_employees: employees.length,
            cache_hits: cacheMetrics.cacheHits,
            pattern_hits: cacheMetrics.patternHits,
          },
        );
      }

      cacheMetrics.cacheMisses++;

      // Check for pattern match before rule-based analysis (any supported state)
      const normalizedState = normalizeState(employee.location || "");
      const patternMatch = checkPatternMatch(employee, highConfidencePatterns);

      if (patternMatch && patternMatch.violationTypes.length > 0) {
        cacheMetrics.patternHits++;
        console.log(
          `Pattern HIT for employee: ${employee.name}, signature: ${
            generatePatternSignature(employee).signatureString
          }`,
        );

        // Use pattern-predicted violations with populated fields
        const predictedViolations: ViolationResult[] =
          patternMatch.violationTypes.map((type) => {
            const rule = STATE_RULES[normalizedState as SupportedState] || null;
            const fixTemplate =
              fixTemplates[type] || fixTemplates.pattern_matched;
            const suggestedFix = fixTemplate({
              employeeName: employee.name || "[Employee Name]",
              violationType: type,
              state: normalizedState,
            });

            return {
              employee_name: employeeName,
              violation_type: type,
              severity: (Object.entries(patternMatch.severityBreakdown).find(
                ([_, count]) => count > 0,
              )?.[0] || "medium") as "critical" | "high" | "medium" | "low",
              description: `Pattern-predicted violation: ${type}. Detailed payroll records required for exact amounts.`,
              law_citation:
                rule?.lawCitations[type.replace(/_/g, "")] || null,
              penalty_estimate: `Pending detailed payroll review for calculation`,
              current_value: `Insufficient data to determine current compliance state`,
              required_value: `${normalizedState} state compliance requirements (see suggested fix for details)`,
              suggested_fix: suggestedFix,
              combo_violations: [],
              industry_context: null,
              detected_loopholes: [],
            };
          });

        allViolations.push(...predictedViolations);
        if (normalizedState === "CA") {
          caViolations.push(...predictedViolations);
        }

        // Track pattern prediction for accuracy update
        const { signatureString } = generatePatternSignature(employee);
        patternPredictions.set(signatureString, patternMatch.violationTypes);

        cacheMetrics.patternSkippedAI++;
        analyzedEmployees.push({
          employee,
          violations: predictedViolations,
          isPatternHit: true,
        });

        progressEvents.push({
          event: "employee_analyzed",
          timestamp: new Date().toISOString(),
          details: employeeName,
        });

        totalEmployeesProcessed++;
        continue;
      } else if (patternMatch && patternMatch.violationTypes.length === 0) {
        cacheMetrics.patternHits++;
        console.log(
          `Pattern HIT for employee: ${employee.name}, signature: ${
            generatePatternSignature(employee).signatureString
          } (compliant)`,
        );

        cacheMetrics.patternSkippedAI++;

        // Track pattern prediction for accuracy update
        const { signatureString } = generatePatternSignature(employee);
        patternPredictions.set(signatureString, []); // Predicted no violations

        analyzedEmployees.push({
          employee,
          violations: [],
          isPatternHit: true,
        });

        progressEvents.push({
          event: "employee_analyzed",
          timestamp: new Date().toISOString(),
          details: employeeName,
        });

        totalEmployeesProcessed++;
        continue;
      } else {
        cacheMetrics.patternMisses++;
      }

      // Run rule-based analysis
      const analysisResult = await analyzeSingleEmployee(employee, userId);
      const { violations: employeeViolations } = analysisResult;

      cacheMetrics.lowConfidenceCacheMisses++;
      allViolations.push(...employeeViolations);
      if (normalizedState === "CA") {
        caViolations.push(...employeeViolations);
      }

      analyzedEmployees.push({
        employee,
        violations: employeeViolations,
        isPatternHit: false,
      });

      // Log employee_analyzed event
      progressEvents.push({
        event: "employee_analyzed",
        timestamp: new Date().toISOString(),
        details: employeeName,
      });

      totalEmployeesProcessed++;
    } catch (error) {
      console.error(`Error analyzing employee ${employeeName}:`, error);
      progressEvents.push({
        event: "employee_analyzed",
        timestamp: new Date().toISOString(),
        details: `${employeeName} (error)`,
      });
      totalEmployeesProcessed++;
    }
  }

  cacheMetrics.sequentialRulesTime = Date.now() - phase1StartTime;

  // Fire 50% milestone webhook after rules phase completes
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
    ).catch((err) => {
      console.error("Failed to send 50% milestone webhook:", err);
    });
  }

  // Batch cache writes for analyzed employees
  const cachePromises = analyzedEmployees.map((result) => {
    const fingerprint = generateEmployeeFingerprint(result.employee);
    const violationTypes = result.violations.map((v) => v.violation_type);
    const violationSeverities = result.violations.reduce(
      (acc, v) => {
        acc[v.violation_type] = v.severity;
        return acc;
      },
      {} as Record<string, "critical" | "high" | "medium" | "low">,
    );
    const severityBreakdown = result.violations.reduce(
      (acc, v) => {
        acc[v.severity] = (acc[v.severity] || 0) + 1;
        return acc;
      },
      { critical: 0, high: 0, medium: 0, low: 0 } as Record<string, number>,
    );

    return setCachedAnalysis({
      user_id: userId,
      employee_fingerprint: fingerprint,
      employee_name: result.employee.name || "Unknown",
      violations_detected: result.violations.length,
      violation_types: violationTypes,
      violation_severities: violationSeverities,
      severity_breakdown: severityBreakdown,
      checked_by: "rules",
      confidence_score: result.isPatternHit
        ? 98
        : result.violations.length > 0
        ? 98
        : 100,
      expires_at: null,
    });
  });

  if (cachePromises.length > 0) {
    await Promise.all(cachePromises);
  }

  // Fire 75% milestone webhook before Phase 3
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
    ).catch((err) => {
      console.error("Failed to send 75% milestone webhook:", err);
    });
  }

  // Update progress: entering finalization phase
  await updateAnalysisProgress(checkId, 90, employees.length, "finalizing", {
    violations_saved: allViolations.length,
  });

  // ===== PHASE 3: PATTERN LEARNING =====
  // Detect and update patterns from analysis results (fire-and-forget)
  const patternDetectionPromises: Promise<void>[] = [];
  const patternAccuracyUpdates: Promise<void>[] = [];

  for (const result of analyzedEmployees) {
    patternDetectionPromises.push(
      detectPattern(userId, result.employee, result.violations),
    );

    // Update pattern accuracy for pattern-matched results
    const { signatureString } = generatePatternSignature(result.employee);
    const predictedViolations = patternPredictions.get(signatureString);
    if (predictedViolations !== undefined) {
      const actualViolations = result.violations.map((v) => v.violation_type);
      patternAccuracyUpdates.push(
        updatePatternAccuracy(
          userId,
          signatureString,
          predictedViolations,
          actualViolations,
        ),
      );
    }
  }

  // Execute pattern detection and accuracy updates in parallel (fire-and-forget)
  Promise.all(patternDetectionPromises).catch((err) => {
    console.error("Pattern detection failed:", err);
  });

  Promise.all(patternAccuracyUpdates).catch((err) => {
    console.error("Pattern accuracy update failed:", err);
  });

  // Calculate cache hit rate
  if (cacheMetrics.totalLookups > 0) {
    cacheMetrics.cacheHitRate =
      (cacheMetrics.cacheHits / cacheMetrics.totalLookups) * 100;
  }

  const patternSkipRate =
    analyzedStateEmployeesCount > 0
      ? ((cacheMetrics.patternSkippedAI / analyzedStateEmployeesCount) * 100).toFixed(1)
      : "0.0";

  console.log(
    `[Complete] Processed ${employees.length} employees (Analyzed: ${analyzedStateEmployeesCount}, Skipped: ${skippedEmployeesCount}): ${
      cacheMetrics.patternSkippedAI
    } pattern-matched (${patternSkipRate}%), Total: ${((Date.now() - startTime) / 1000).toFixed(2)}s`,
  );
  console.log(
    `Pattern Performance: ${cacheMetrics.patternHits} hits, ${
      cacheMetrics.patternMisses
    } misses | Cache Hit Rate: ${cacheMetrics.cacheHitRate.toFixed(1)}%`,
    cacheMetrics,
  );

  // Calculate compliance score based on employees actually analyzed
  const violationsFound = allViolations.length;
  const uniqueEmployeesWithViolations = new Set(allViolations.map((v) => v.employee_name)).size;
  const complianceScore = Math.round(
    calculateComplianceScore(analyzedStateEmployeesCount, uniqueEmployeesWithViolations),
  );
  const processingTimeSeconds = Math.round(
    (Date.now() - startTime) / 1000,
  );

  // Calculate severity breakdown and risk score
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

  // Save violations to database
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

  // Update progress: violations saved
  await updateAnalysisProgress(checkId, 95, employees.length, "finalizing", {
    violations_saved: allViolations.length,
  });
  // Update compliance check with results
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

  // Update progress: completed
  // Log batch_completed event (Comment 4)
  progressEvents.push({
    event: "batch_completed",
    timestamp: new Date().toISOString(),
    details: `${violationsFound} violations found in ${employees.length} employees`,
  });

  await updateAnalysisProgress(checkId, 100, employees.length, "completed", {
    processing_time_seconds: processingTimeSeconds,
    violations_found: violationsFound,
    events: progressEvents.slice(-10), // Keep last 10 events in phase_details
  });

  // Fire 100% milestone webhook on completion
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
    ).catch((err) => {
      console.error("Failed to send 100% milestone webhook:", err);
    });
  }

  // PAGA Exposure calculation: estimated class size is unique CA employees affected by violations
  let pagaExposure: PAGAExposure | null = null;
  if (caEmployeesCount > 0) {
    const affectedCaEmployees = new Set(caViolations.map((v) => v.employee_name));
    const estimatedClassSize = affectedCaEmployees.size;
    // Use a default pay-period count of 1 for single cycle upload instead of total employees length
    const payPeriodsAffected = 1;
    pagaExposure = calculatePAGAExposure(
      caViolations,
      payPeriodsAffected,
      estimatedClassSize,
    );
  }

  if (webhookUrl && apiKeyId && apiKeySecret) {
    const payload: WebhookPayload = {
      event: "batch.completed",
      batch_id: checkId,
      timestamp: new Date().toISOString(),
      data: {
        total_employees: employees.length,
        analyzed_employees: analyzedStateEmployeesCount,
        skipped_employees: skippedEmployeesCount,
        violations_found: violationsFound,
        compliance_score: complianceScore,
        risk_score: riskScore,
        processing_time_seconds: processingTimeSeconds,
        status: "completed",
        paga_exposure: pagaExposure || undefined,
      },
    };

    // Do not await; errors should not block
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
    analyzedEmployees: analyzedStateEmployeesCount,
    skippedEmployees: skippedEmployeesCount,
    violationsFound,
    complianceScore,
    processingTimeSeconds,
    cacheMetrics,
    paga_exposure: pagaExposure || undefined,
  };
}


export async function analyzeBatchCompliance(
  checkIds: string[],
  userId: string,
): Promise<AnalysisResult[]> {
  // Process all checks in parallel
  const analysisPromises = checkIds.map((checkId) =>
    analyzePayrollCompliance(checkId, userId),
  );

  return await Promise.all(analysisPromises);
}

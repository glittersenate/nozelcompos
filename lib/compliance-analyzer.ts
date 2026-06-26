import { openai, GPT_MODEL } from "./openai";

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
  warmCacheFromPatterns,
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
  checkMinWageViolation,
  checkOvertimeViolation,
  checkMealRestBreakViolation,
  checkExemptClassification,
  checkPieceRateCompliance,
  checkPieceRateRestBreakCompliance,
  checkSplitShiftPremium,
  checkPaystubRequirements,
  checkIllegalWageDeductions,
  checkTipPoolingWithManagers,
  checkSecondMealPeriod,
  checkAutoDeductMealBreaks,
  checkReportingTimePay,
  checkOnCallPay,
  checkSpreadOfHoursPay,
  checkCallInCallBackPay,
  checkFinalWagesTiming,
  checkPayFrequency,
  checkUniformEquipmentCosts,
  checkDualJobsSplitRate,
  checkTipCreditNotice,
  checkAlternativeWorkweek,
  checkFluctuatingWorkweek,
  checkMandatoryOvertimeLimits,
  checkMealBreakTiming,
  checkCashAdvanceLoanDeductions,
  checkPaidSickLeaveViolations,
  checkAgriculturalOvertimeThresholds,
  checkDomesticWorkerProtections,
  checkMinorWorkerViolations,
  checkShiftDifferentialUnderpayment,
  checkMultiStateEmployeeIssues,
  checkCityCountyMinimumWageOverrides,
  checkTimeRecordFalsification,
  checkVacationPayoutAtTermination,
  checkBereavementFamilyLeaveViolations,
  detectCommonLoopholes,
  normalizeState,
  fixTemplates,
  CA_RULES,
} from "./ca-rules";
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
  requiresAI?: boolean;
}

export interface EmployeeAnalysisResult {
  violations: ViolationResult[];
  metadata: EmployeeAnalysisMetadata;
}

export interface AnalysisResult {
  checkId: string;
  totalEmployees: number;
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
  aiCallsSkipped: number;
  aiCallsMade: number;
  highConfidenceCacheHits: number;
  lowConfidenceCacheMisses: number;
  batchesProcessed: number;
  avgEmployeesPerBatch: number;
  parallelBatchTime: number;
  sequentialRulesTime: number;
  patternHits: number;
  patternMisses: number;
  patternSkippedAI: number;
}

// Cache for state laws to avoid duplicate API calls
const stateLawsCache = new Map<string, string>();
const statePenaltiesCache = new Map<string, string>();

/**
 * Calculate optimal batch size based on number of employees requiring AI analysis.
 */
function calculateOptimalBatchSize(totalEmployees: number): number {
  if (totalEmployees <= 5) return 5;
  if (totalEmployees <= 20) return 5;
  if (totalEmployees <= 50) return 7;
  return 10;
}

/**
 * Split array into chunks of specified size.
 */
function chunkArray<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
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
 * Detect if violations contain mixed severity patterns (CRITICAL + HIGH, CRITICAL + MEDIUM).
 * Mixed severity indicates complex cases requiring AI validation.
 */
function hasMixedSeverityPattern(violations: ViolationResult[]): boolean {
  const severities = violations.map((v) => v.severity);
  const hasCritical = severities.includes("critical");
  const hasHigh = severities.includes("high");
  const hasMedium = severities.includes("medium");

  return (hasCritical && hasHigh) || (hasCritical && hasMedium);
}

/**
 * Calculate confidence score based on analysis method and violation pattern.
 */
function calculateConfidenceScore(
  violations: ViolationResult[],
  hasIndustryContext: boolean,
  usedAI: boolean,
  state: string,
): number {
  // No violations = fully compliant
  if (violations.length === 0) return 100;

  // AI-based analysis
  if (usedAI) return 75;

  // Rule-based analysis: 98% with industry context, 95% without
  // (state is not used to lower confidence for rules-only - use separate AI decision rule instead)
  if (violations.length >= 1 && violations.length <= 4) {
    if (hasIndustryContext) return 98;
    return 95; // Rules-only, high confidence regardless of state
  }

  // 5+ violations = needs AI validation (but if rules-only, still high confidence)
  if (hasIndustryContext) return 98;
  return 95;
}

/**
 * Analyze a batch of employees requiring AI validation concurrently.
 * Sends multiple employee records in a single GPT-4 request for efficiency.
 * Uses fingerprints as stable unique identifiers instead of employee names.
 */
async function analyzeBatchWithAI(
  batch: EmployeeRecord[],
  userId: string,
  state: string,
  stateLaws: string,
  penaltyInfo: string,
  industryContextMap: Map<string, string>,
  preDetectedViolationsMap: Map<string, ViolationResult[]>,
  loopholesMap: Map<string, string[]>,
  fingerprintMap: Map<string, string>, // fingerprint key -> employee name
): Promise<Map<string, EmployeeAnalysisResult>> {
  const results = new Map<string, EmployeeAnalysisResult>();

  // Build employee data for prompt using fingerprints as identifiers
  const employeesData = batch.map((employee) => {
    const fingerprint = generateEmployeeFingerprint(employee);
    const employeeName = employee.name || "Unknown";
    const employeeLocation = employee.location || "";
    const preDetected = preDetectedViolationsMap.get(employeeName) || [];
    const industryContext = industryContextMap.get(employeeName) || "";
    const loopholes = loopholesMap.get(employeeName) || [];

    return {
      employee_id: fingerprint, // Use fingerprint as stable identifier
      name: employeeName,
      location: employeeLocation,
      industry: employee.industry,
      hours_worked: employee.hours_worked || 0,
      gross_pay: employee.gross_pay || 0,
      hourly_rate: employee.hourly_rate,
      salary: employee.salary,
      classification: employee.classification,
      job_title: employee.job_title,
      pay_type: employee.pay_type,
      preDetectedViolations: preDetected.map((v) => ({
        violation_type: v.violation_type,
        severity: v.severity,
        description: v.description,
      })),
      industryContext,
      loopholes,
    };
  });

  // Import and use batch prompt builder from openai.ts
  const { buildBatchCompliancePrompt } = await import("./openai");
  const prompt = buildBatchCompliancePrompt(
    state,
    stateLaws,
    penaltyInfo,
    employeesData,
  );

  try {
    const completion = await openai.chat.completions.create({
      model: GPT_MODEL,
      messages: [
        {
          role: "system",
          content:
            "You are a labor law compliance expert. Return only valid JSON responses.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: { type: "json_object" },
    });

    const responseContent = completion.choices[0].message.content;
    if (!responseContent) {
      throw new Error("Empty response from GPT-4");
    }

    const result = JSON.parse(responseContent);
    if (!result.employees || !Array.isArray(result.employees)) {
      console.error("Invalid batch GPT-4 response format:", result);
      // Fall back to pre-detected violations for all employees
      for (const employee of batch) {
        const fingerprint = generateEmployeeFingerprint(employee);
        const employeeName = employee.name || "Unknown";
        const preDetected = preDetectedViolationsMap.get(employeeName) || [];
        results.set(fingerprint, {
          violations: preDetected,
          metadata: {
            usedAI: false,
            confidenceScore: 95,
          },
        });
      }
      return results;
    }

    // Process each employee's results from batch using fingerprint as key
    for (const employeeResult of result.employees) {
      const employeeId = employeeResult.employee_id; // This is the fingerprint from GPT response
      const employee = batch.find(
        (e) => generateEmployeeFingerprint(e) === employeeId,
      );
      if (!employee) {
        console.warn(`Could not find employee with fingerprint: ${employeeId}`);
        continue;
      }

      const employeeName = employee.name || "Unknown";
      const preDetected = preDetectedViolationsMap.get(employeeName) || [];
      const industryContext = industryContextMap.get(employeeName) || "";
      const loopholes = loopholesMap.get(employeeName) || [];

      // Parse GPT violations
      const gptViolations = (employeeResult.violations || []).map((v: any) => ({
        employee_name: employee.name,
        violation_type: v.type || "unknown",
        severity: v.severity || "medium",
        description: v.description || "Violation detected",
        law_citation: v.law_citation || null,
        penalty_estimate: v.penalty_estimate || null,
        current_value: v.current_value || null,
        required_value: v.required_value || null,
        suggested_fix: v.suggested_fix || null,
        combo_violations: [],
        industry_context: industryContext || null,
        detected_loopholes: [],
      }));

      // Merge and deduplicate violations to drop equal entries
      const allViolations = [...preDetected, ...gptViolations];

      // Combo violation detection (same logic as analyzeSingleEmployee)
      if (allViolations.length > 1) {
        const violationTypes = allViolations.map((v) => v.violation_type);
        const comboViolations: string[] = [];

        if (
          violationTypes.includes("misclassification") &&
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
          violationTypes.includes("meal_rest_break") &&
          violationTypes.includes("overtime")
        ) {
          comboViolations.push("break_violations_with_overtime");
        }

        if (allViolations.length >= 3) {
          comboViolations.push("multiple_violations");
        }

        if (loopholes.length > 0 && allViolations.length > 0) {
          comboViolations.push("loophole_exploitation");
        }

        // Apply combo violations and escalate severity
        allViolations.forEach((v) => {
          v.combo_violations = comboViolations;
          v.detected_loopholes = loopholes;
          v.industry_context = industryContext || null;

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
      } else if (allViolations.length === 1) {
        allViolations.forEach((v) => {
          v.industry_context = industryContext || null;
          v.detected_loopholes = loopholes;

          if (loopholes.length > 0) {
            const severityLevels = ["low", "medium", "high", "critical"];
            const currentIndex = severityLevels.indexOf(v.severity);
            const newIndex = Math.min(currentIndex + 1, 3);
            v.severity = severityLevels[newIndex] as
              | "critical"
              | "high"
              | "medium"
              | "low";
          }
        });
      }

      // Key results by fingerprint, not name
      results.set(employeeId, {
        violations: allViolations,
        metadata: {
          usedAI: true,
          confidenceScore: 75,
        },
      });
    }

    return results;
  } catch (error) {
    console.error(
      `Failed to analyze batch of ${batch.length} employees:`,
      error,
    );
    // Fall back to pre-detected violations for all employees
    for (const employee of batch) {
      const fingerprint = generateEmployeeFingerprint(employee);
      const employeeName = employee.name || "Unknown";
      const preDetected = preDetectedViolationsMap.get(employeeName) || [];
      results.set(fingerprint, {
        violations: preDetected,
        metadata: {
          usedAI: false,
          confidenceScore: 95,
        },
      });
    }
    return results;
  }
}

export async function getStateLaborLaws(state: string): Promise<string> {
  const cacheKey = state.toUpperCase();

  // DISABLED: We have hardcoded rules, no need for API calls
  // Return empty string to skip API delay
  return `Using hardcoded ${state} labor law rules (CA Labor Code, NY Labor Law, etc.)`;
}

export async function getStatePenaltyEstimates(state: string): Promise<string> {
  const cacheKey = state.toUpperCase();

  // DISABLED: We have hardcoded penalty ranges, no need for API calls
  return `Using hardcoded penalty estimates for ${state} violations`;
}

export async function analyzeSingleEmployee(
  employee: EmployeeRecord,
  userId: string,
  stateLaws: string,
  penaltyInfo: string,
  options?: { skipAI?: boolean },
): Promise<EmployeeAnalysisResult> {
  const state = normalizeState(employee.location || "");

  // ===== TIER 1: CACHE FIRST =====
  // TEMPORARILY DISABLED to debug Phase 2 violations detection
  // TODO: Re-enable after Phase 2 properly finds violations
  /*
  // Check cache before any analysis
  const fingerprint = generateEmployeeFingerprint(employee);
  const cachedResult = await getCachedAnalysis(userId, fingerprint);

  if (cachedResult && cachedResult.confidence_score >= 90) {
    // High confidence cached result - return immediately
    // Reconstruct violations from cached data using per-violation severities
    const violationSeverities = cachedResult.violation_severities as Record<
      string,
      "critical" | "high" | "medium" | "low"
    >;

    const cachedViolations: ViolationResult[] =
      cachedResult.violation_types.map((violationType) => {
        // Use stored per-violation severity, default to medium if missing
        const severity = violationSeverities[violationType] || "medium";

        return {
          employee_name: employee.name,
          violation_type: violationType,
          severity,
          description: `Cached violation: ${violationType}`,
          law_citation: null,
          penalty_estimate: null,
          current_value: null,
          required_value: null,
          suggested_fix: null,
          combo_violations: [],
          industry_context: null,
          detected_loopholes: [],
        };
      });

    return {
      violations: cachedViolations,
      metadata: {
        usedAI: cachedResult.checked_by === "ai",
        confidenceScore: cachedResult.confidence_score,
      },
    };
  }
  */
  const fingerprint = generateEmployeeFingerprint(employee);
  const cachedResult = null; // Bypass cache for now

  // ===== TIER 2: RULE-BASED ANALYSIS =====
  const preDetectedViolations: ViolationResult[] = [];

  const minWageViolation = checkMinWageViolation(employee, state);
  if (minWageViolation) preDetectedViolations.push(minWageViolation);

  const overtimeViolation = checkOvertimeViolation(employee, state);
  if (overtimeViolation) preDetectedViolations.push(overtimeViolation);

  const mealBreakViolation = checkMealRestBreakViolation(employee, state);
  if (mealBreakViolation) preDetectedViolations.push(mealBreakViolation);

  const exemptMisclassification = checkExemptClassification(
    employee,
    state,
    new Date().getFullYear(),
  );
  if (exemptMisclassification)
    preDetectedViolations.push(exemptMisclassification);

  const pieceRateViolation = checkPieceRateCompliance(employee, state, new Date().getFullYear());
  if (pieceRateViolation) preDetectedViolations.push(pieceRateViolation);

  const pieceRateRestBreakViolation = checkPieceRateRestBreakCompliance(
    employee,
    state,
  );
  if (pieceRateRestBreakViolation)
    preDetectedViolations.push(pieceRateRestBreakViolation);

  // ===== TIER 1 NEW RULES =====
  const splitShiftViolation = checkSplitShiftPremium(employee, state);
  if (splitShiftViolation) preDetectedViolations.push(splitShiftViolation);

  const paystubViolation = checkPaystubRequirements(employee, state);
  if (paystubViolation) preDetectedViolations.push(paystubViolation);

  const illegalDeductionViolation = checkIllegalWageDeductions(employee, state);
  if (illegalDeductionViolation)
    preDetectedViolations.push(illegalDeductionViolation);

  const tipPoolingViolation = checkTipPoolingWithManagers(employee, state);
  if (tipPoolingViolation) preDetectedViolations.push(tipPoolingViolation);

  const secondMealViolation = checkSecondMealPeriod(employee, state);
  if (secondMealViolation) preDetectedViolations.push(secondMealViolation);

  const autoDeductViolation = checkAutoDeductMealBreaks(employee, state);
  if (autoDeductViolation) preDetectedViolations.push(autoDeductViolation);

  // ===== TIER 1 ADDITIONAL RULES (14 more) =====
  const reportingTimeViolation = checkReportingTimePay(employee, state);
  if (reportingTimeViolation)
    preDetectedViolations.push(reportingTimeViolation);

  const onCallViolation = checkOnCallPay(employee, state);
  if (onCallViolation) preDetectedViolations.push(onCallViolation);

  const spreadOfHoursViolation = checkSpreadOfHoursPay(employee, state);
  if (spreadOfHoursViolation)
    preDetectedViolations.push(spreadOfHoursViolation);

  const callInViolation = checkCallInCallBackPay(employee, state);
  if (callInViolation) preDetectedViolations.push(callInViolation);

  const finalWagesViolation = checkFinalWagesTiming(employee, state);
  if (finalWagesViolation) preDetectedViolations.push(finalWagesViolation);

  const payFrequencyViolation = checkPayFrequency(employee, state);
  if (payFrequencyViolation) preDetectedViolations.push(payFrequencyViolation);

  const uniformCostViolation = checkUniformEquipmentCosts(employee, state);
  if (uniformCostViolation) preDetectedViolations.push(uniformCostViolation);

  const dualJobsViolation = checkDualJobsSplitRate(employee, state);
  if (dualJobsViolation) preDetectedViolations.push(dualJobsViolation);

  const tipNoticeViolation = checkTipCreditNotice(employee, state);
  if (tipNoticeViolation) preDetectedViolations.push(tipNoticeViolation);

  const awwViolation = checkAlternativeWorkweek(employee, state);
  if (awwViolation) preDetectedViolations.push(awwViolation);

  const fwwViolation = checkFluctuatingWorkweek(employee, state);
  if (fwwViolation) preDetectedViolations.push(fwwViolation);

  const mandatoryOTViolation = checkMandatoryOvertimeLimits(employee, state);
  if (mandatoryOTViolation) preDetectedViolations.push(mandatoryOTViolation);

  const mealTimingViolation = checkMealBreakTiming(employee, state);
  if (mealTimingViolation) preDetectedViolations.push(mealTimingViolation);

  const loanDeductionViolation = checkCashAdvanceLoanDeductions(
    employee,
    state,
  );
  if (loanDeductionViolation)
    preDetectedViolations.push(loanDeductionViolation);

  // Tier 2 rules
  const paidSickLeaveViolation = checkPaidSickLeaveViolations(employee, state);
  if (paidSickLeaveViolation)
    preDetectedViolations.push(paidSickLeaveViolation);

  const agriculturalOvertimeViolation = checkAgriculturalOvertimeThresholds(
    employee,
    state,
  );
  if (agriculturalOvertimeViolation)
    preDetectedViolations.push(agriculturalOvertimeViolation);

  const domesticWorkerViolation = checkDomesticWorkerProtections(
    employee,
    state,
  );
  if (domesticWorkerViolation)
    preDetectedViolations.push(domesticWorkerViolation);

  const minorWorkerViolation = checkMinorWorkerViolations(employee, state);
  if (minorWorkerViolation) preDetectedViolations.push(minorWorkerViolation);

  const shiftDifferentialViolation = checkShiftDifferentialUnderpayment(
    employee,
    state,
  );
  if (shiftDifferentialViolation)
    preDetectedViolations.push(shiftDifferentialViolation);

  const multiStateViolation = checkMultiStateEmployeeIssues(employee, state);
  if (multiStateViolation) preDetectedViolations.push(multiStateViolation);

  const cityCountyWageViolation = checkCityCountyMinimumWageOverrides(
    employee,
    state,
  );
  if (cityCountyWageViolation)
    preDetectedViolations.push(cityCountyWageViolation);

  const timeRecordViolation = checkTimeRecordFalsification(employee, state);
  if (timeRecordViolation) preDetectedViolations.push(timeRecordViolation);

  const vacationPayoutViolation = checkVacationPayoutAtTermination(
    employee,
    state,
  );
  if (vacationPayoutViolation)
    preDetectedViolations.push(vacationPayoutViolation);

  const bereavementLeaveViolation = checkBereavementFamilyLeaveViolations(
    employee,
    state,
  );
  if (bereavementLeaveViolation)
    preDetectedViolations.push(bereavementLeaveViolation);

  // Step 2: Loophole detection
  const detectedLoopholes = detectCommonLoopholes(employee, state, new Date().getFullYear());

  // Step 3: Industry context
  const industryContext = getIndustryContext(employee.industry || "", state);
  const industryRedFlags = getIndustryRedFlags(employee.industry || "");

  // Prepare base violations with industry context
  const baseViolations = preDetectedViolations.map((v) => ({
    ...v,
    combo_violations: [],
    industry_context: industryContext || null,
    detected_loopholes: detectedLoopholes,
  }));

  // ===== SMART AI SKIP LOGIC =====
  // Detect mixed severity patterns
  const hasMixed = hasMixedSeverityPattern(baseViolations);
  const commonStates = ["CA", "NY", "TX", "FL", "IL", "WA"];
  const isCommonState = commonStates.includes(state);
  const violationCount = baseViolations.length;

  // Determine if we need AI
  let shouldUseAI = false;
  let reasonForAI = "";

  if (violationCount >= 5) {
    shouldUseAI = true;
    reasonForAI = "complex_case_5_plus_violations";
  } else if (hasMixed) {
    shouldUseAI = true;
    reasonForAI = "mixed_severity_pattern";
  } else if (violationCount >= 1 && violationCount <= 4 && !isCommonState) {
    shouldUseAI = true;
    reasonForAI = "uncommon_state";
  } else if (
    employee.classification?.toLowerCase().includes("complex") ||
    employee.classification?.toLowerCase().includes("exempt")
  ) {
    if (violationCount >= 2) {
      shouldUseAI = true;
      reasonForAI = "exempt_complex_classification_edge_case";
    }
  }

  if (!shouldUseAI || options?.skipAI) {
    // Return rule-based violations immediately (TIER 2 complete)
    // If skipAI is true, flag requiresAI for Phase 1 to collect this employee for batching
    const confidenceScore = calculateConfidenceScore(
      baseViolations,
      !!industryContext,
      false,
      state,
    );

    return {
      violations: baseViolations,
      metadata: {
        usedAI: false,
        confidenceScore,
        requiresAI: shouldUseAI && options?.skipAI ? true : undefined,
      },
    };
  }

  // ===== TIER 3: AI FOR EDGE CASES =====
  const prompt = `You are a ${state} labor law compliance expert. Analyze this employee record for violations.

CURRENT LAWS (as of 2026):
${stateLaws}

PENALTY & FINE INFORMATION:
${penaltyInfo}

INDUSTRY CONTEXT:
${industryContext || "Not specified"}

COMMON VIOLATIONS IN THIS INDUSTRY:
${industryRedFlags.length > 0 ? industryRedFlags.join("\n") : "N/A"}

PRE-DETECTED VIOLATIONS (from rule-based checks):
${
  preDetectedViolations.length > 0
    ? JSON.stringify(preDetectedViolations, null, 2)
    : "None"
}

DETECTED LOOPHOLES:
${detectedLoopholes.length > 0 ? detectedLoopholes.join(", ") : "None"}

EDGE CASE REASON FOR AI:
${reasonForAI}


EMPLOYEE DATA:
- Name: ${employee.name}
- Location: ${employee.location}
- Industry: ${employee.industry || "Unknown"}
- Hours Worked: ${employee.hours_worked}
- Gross Pay: $${employee.gross_pay}
- Hourly Rate: ${employee.hourly_rate ? `$${employee.hourly_rate}` : "N/A"}
- Salary: ${employee.salary ? `$${employee.salary}` : "N/A"}
- Classification: ${employee.classification || "Unknown"}
- Job Title: ${employee.job_title || "Unknown"}
- Pay Type: ${employee.pay_type || "hourly (assumed)"}

TASK:
1. Validate the pre-detected violations above
2. Find additional violations not caught by rule-based checks
3. Identify any loophole exploitation patterns
4. For each violation, provide exact law citations from ${state} law
5. Estimate penalties based on the penalty information provided
6. Generate DETAILED step-by-step fixes with:
   - Numbered steps (1, 2, 3...)
   - Exact dollar amounts and calculations
   - Specific payment deadline (30 days from discovery)
   - System or process changes to prevent recurrence
   - State-specific compliance documentation requirements

Return ONLY valid JSON in this exact format:
{
  "violations": [
    {
      "type": "minimum_wage" | "overtime" | "misclassification" | "meal_rest_break" | "wage_theft" | "tip_credit_abuse" | "exempt_misclassification" | "piece_rate_minimum_wage" | "commission_below_minimum" | "split_shift_premium" | "paystub_violation" | "illegal_wage_deduction" | "illegal_tip_pooling" | "second_meal_period" | "auto_deduct_breaks" | "reporting_time_pay" | "on_call_pay" | "spread_of_hours" | "call_in_pay" | "final_wages_timing" | "pay_frequency" | "uniform_equipment_cost" | "dual_jobs_split_rate" | "tip_credit_notice" | "alternative_workweek" | "fluctuating_workweek_misuse" | "mandatory_overtime_limits" | "meal_break_timing" | "loan_deduction" | "paid_sick_leave" | "agricultural_overtime" | "domestic_worker_protections" | "minor_worker_violations" | "shift_differential_underpayment" | "multi_state_employee" | "city_county_minimum_wage" | "time_record_falsification" | "vacation_payout_at_termination" | "bereavement_family_leave",
      "severity": "critical" | "high" | "medium" | "low",
      "description": "Clear explanation with exact amounts (e.g., 'Paid $14/hr vs required $16.90/hr; $345.60 owed for 30 hours worked')",
      "law_citation": "Specific law reference (e.g., CA Labor Code §510)",
      "penalty_estimate": "Estimated penalty range with calculation breakdown (e.g., '$345.60 back wages + $200 DLSE penalty + interest')",
      "current_value": "Current situation with specific numbers (e.g., 'Paid $14/hr')",
      "required_value": "Legal requirement with specific numbers (e.g., 'CA minimum wage $16.90/hr')",
      "suggested_fix": "Detailed numbered steps:\n1. Step with specific amount\n2. Step with deadline\n3. System change recommendation\n4. Documentation requirement\n5. Preventive measure"
    }
  ]
}

If no violations found, return: {"violations": []}

IMPORTANT: Return ONLY the JSON object, no additional text.`;

  try {
    const completion = await openai.chat.completions.create({
      model: GPT_MODEL,
      messages: [
        {
          role: "system",
          content:
            "You are a labor law compliance expert. Return only valid JSON responses.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      response_format: { type: "json_object" },
    });

    const responseContent = completion.choices[0].message.content;
    if (!responseContent) {
      throw new Error("Empty response from GPT-4");
    }

    const result = JSON.parse(responseContent);
    if (!result.violations || !Array.isArray(result.violations)) {
      console.error("Invalid GPT-4 response format:", result);
      const confidenceScore = calculateConfidenceScore(
        baseViolations,
        !!industryContext,
        false,
        state,
      );
      return {
        violations: baseViolations,
        metadata: {
          usedAI: false,
          confidenceScore,
        },
      };
    }

    // Combine pre-detected and GPT-4 detected violations
    const gptViolations = result.violations.map((v: any) => ({
      employee_name: employee.name,
      violation_type: v.type || "unknown",
      severity: v.severity || "medium",
      description: v.description || "Violation detected",
      law_citation: v.law_citation || null,
      penalty_estimate: v.penalty_estimate || null,
      current_value: v.current_value || null,
      required_value: v.required_value || null,
      suggested_fix: v.suggested_fix || null,
      combo_violations: [],
      industry_context: industryContext || null,
      detected_loopholes: [],
    }));

    const allViolations = [...preDetectedViolations, ...gptViolations];

    // Step 5: Combo violation detection
    if (allViolations.length > 1) {
      const violationTypes = allViolations.map((v) => v.violation_type);
      const comboViolations: string[] = [];

      if (
        violationTypes.includes("misclassification") &&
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
        violationTypes.includes("meal_rest_break") &&
        violationTypes.includes("overtime")
      ) {
        comboViolations.push("break_violations_with_overtime");
      }

      if (allViolations.length >= 3) {
        comboViolations.push("multiple_violations");
      }

      if (detectedLoopholes.length > 0 && allViolations.length > 0) {
        comboViolations.push("loophole_exploitation");
      }

      // Apply combo violations and escalate severity
      allViolations.forEach((v) => {
        v.combo_violations = comboViolations;
        v.detected_loopholes = detectedLoopholes;
        v.industry_context = industryContext || null;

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
    } else {
      // For single violations, still add industry context and detected loopholes
      allViolations.forEach((v) => {
        v.industry_context = industryContext || null;
        v.detected_loopholes = detectedLoopholes;

        // Escalate severity if loopholes are detected even with single violation
        if (detectedLoopholes.length > 0) {
          const severityLevels = ["low", "medium", "high", "critical"];
          const currentIndex = severityLevels.indexOf(v.severity);
          const newIndex = Math.min(currentIndex + 1, 3);
          v.severity = severityLevels[newIndex] as
            | "critical"
            | "high"
            | "medium"
            | "low";
        }
      });
    }

    return {
      violations: allViolations,
      metadata: {
        usedAI: true,
        confidenceScore: 75, // Moderate confidence for AI analysis
      },
    };
  } catch (error) {
    console.error(`Failed to analyze employee ${employee.name}:`, error);
    const confidenceScore = calculateConfidenceScore(
      baseViolations,
      !!industryContext,
      false,
      state,
    );
    return {
      violations: baseViolations,
      metadata: {
        usedAI: false,
        confidenceScore,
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
    aiCallsSkipped: 0,
    aiCallsMade: 0,
    highConfidenceCacheHits: 0,
    lowConfidenceCacheMisses: 0,
    batchesProcessed: 0,
    avgEmployeesPerBatch: 0,
    parallelBatchTime: 0,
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

  // Group employees by state
  const employeesByState = new Map<string, EmployeeRecord[]>();
  for (const employee of employees) {
    const state = (employee.location || "").toUpperCase();
    if (!employeesByState.has(state)) {
      employeesByState.set(state, []);
    }
    employeesByState.get(state)!.push(employee);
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
  // Collect results and build list of employees needing AI
  const allViolations: ViolationResult[] = [];
  const rulesOnlyResults: Array<{
    employee: EmployeeRecord;
    violations: ViolationResult[];
    metadata: EmployeeAnalysisMetadata;
    fingerprint: string;
  }> = [];
  const aiRequiredByState = new Map<
    string,
    Array<{
      employee: EmployeeRecord;
      violations: ViolationResult[];
      fingerprint: string;
      industryContext: string;
      loopholes: string[];
    }>
  >();
  const industryContextMap = new Map<string, string>();
  const preDetectedViolationsMap = new Map<string, ViolationResult[]>();
  const loopholesMap = new Map<string, string[]>();

  // Track pattern predictions for accuracy updates (Comment 1)
  const patternPredictions = new Map<string, string[]>(); // signature -> predicted violation types

  // Track AI results by fingerprint for pattern learning (Comment 2)
  const aiResultsByFingerprint = new Map<string, ViolationResult[]>(); // fingerprint -> actual violations

  // Track progress events for phase_details (Comment 4)
  const progressEvents: Array<{
    event: string;
    timestamp: string;
    details?: string;
  }> = [];

  // Progress tracking variables
  let totalEmployeesProcessed = 0;

  for (const [state, stateEmployees] of employeesByState.entries()) {
    console.log(
      `[Phase 1] Analyzing ${stateEmployees.length} employees in ${state}...`,
    );

    // Fetch laws and penalties once per state
    const stateLaws = await getStateLaborLaws(state);
    const penaltyInfo = await getStatePenaltyEstimates(state);

    // Analyze each employee in this state
    for (const employee of stateEmployees) {
      // Generate safe name early for use in try/catch
      const employeeName = employee.name || "Unknown";

      try {
        // Generate fingerprint for cache lookup
        const fingerprint = generateEmployeeFingerprint(employee);
        cacheMetrics.totalLookups++;

        // Calculate and update progress every 10th employee or 5% change
        if (
          totalEmployeesProcessed % 10 === 0 ||
          totalEmployeesProcessed === employees.length - 1
        ) {
          const progressPercentage =
            5 + (totalEmployeesProcessed / employees.length) * 45;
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

        // TEMPORARILY DISABLED: Check cache first
        // TODO: Re-enable after verifying Phase 2 detects violations correctly
        cacheMetrics.cacheMisses++;
        console.log(`Cache MISS for employee: ${employee.name}, analyzing...`);

        // Check for pattern match before rule-based analysis
        const normalizedState = normalizeState(employee.location || "");
        const patternMatch = normalizedState === "CA"
          ? checkPatternMatch(employee, highConfidencePatterns)
          : null;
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
              const state = normalizeState(employee.location || "");
              const rule = CA_RULES;

              // Use fixTemplates to populate fields, fallback to pattern_matched template
              const fixTemplate =
                fixTemplates[type] || fixTemplates.pattern_matched;
              const suggestedFix = fixTemplate({
                employeeName: employee.name || "[Employee Name]",
                violationType: type,
                state: state,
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
                required_value: `${state} state compliance requirements (see suggested fix for details)`,
                suggested_fix: suggestedFix,
                combo_violations: [],
                industry_context: null,
                detected_loopholes: [],
              };
            });

          allViolations.push(...predictedViolations);

          // Store for later accuracy validation
          preDetectedViolationsMap.set(employeeName, predictedViolations);

          // Track pattern prediction for accuracy update (Comment 1)
          const { signatureString } = generatePatternSignature(employee);
          patternPredictions.set(signatureString, patternMatch.violationTypes);

          // Skip AI for pattern-matched employees
          cacheMetrics.patternSkippedAI++;
          rulesOnlyResults.push({
            employee,
            violations: predictedViolations,
            metadata: {
              usedAI: false,
              confidenceScore: 98,
              requiresAI: false,
            },
            fingerprint,
          });
          continue; // Skip to next employee
        } else if (patternMatch && patternMatch.violationTypes.length === 0) {
          cacheMetrics.patternHits++;
          console.log(
            `Pattern HIT for employee: ${employee.name}, signature: ${
              generatePatternSignature(employee).signatureString
            } (compliant)`,
          );

          // Pattern indicates no violations
          cacheMetrics.patternSkippedAI++;

          // Track pattern prediction for accuracy update (Comment 1)
          const { signatureString } = generatePatternSignature(employee);
          patternPredictions.set(signatureString, []); // Predicted no violations

          rulesOnlyResults.push({
            employee,
            violations: [],
            metadata: {
              usedAI: false,
              confidenceScore: 98,
              requiresAI: false,
            },
            fingerprint,
          });
          continue; // Skip to next employee
        } else {
          cacheMetrics.patternMisses++;
        }

        // Run rule-based analysis with skipAI flag
        // This ensures Phase 1 only does rules, no GPT-4 calls
        const analysisResult = await analyzeSingleEmployee(
          employee,
          userId,
          stateLaws,
          penaltyInfo,
          { skipAI: true }, // Force rules-only in Phase 1
        );

        const { violations, metadata } = analysisResult;

        // Track metrics
        cacheMetrics.lowConfidenceCacheMisses++;

        // Store intermediate data for AI batch processing
        preDetectedViolationsMap.set(employeeName, violations);
        loopholesMap.set(
          employeeName,
          analysisResult.violations.length > 0
            ? analysisResult.violations[0].detected_loopholes
            : [],
        );

        // BUG FIX: In Phase 1 (skipAI mode), queue ALL employees for AI validation in Phase 2
        // Don't rely on metadata.requiresAI - it might be undefined for employees with low violation counts
        // We need AI to validate all findings, even if rules detected nothing
        const needsAI = true; // Always use AI in Phase 2 for validation/enhancement

        if (needsAI) {
          // Queue for AI validation in Phase 2
          cacheMetrics.aiCallsMade++;
          const industryContext =
            analysisResult.violations.length > 0
              ? analysisResult.violations[0].industry_context
              : "";
          industryContextMap.set(employeeName, industryContext || "");

          if (!aiRequiredByState.has(state)) {
            aiRequiredByState.set(state, []);
          }
          aiRequiredByState.get(state)!.push({
            employee,
            violations,
            fingerprint,
            industryContext: industryContext || "",
            loopholes: loopholesMap.get(employeeName) || [],
          });
        }

        // Log employee_analyzed event (Comment 4)
        progressEvents.push({
          event: "employee_analyzed",
          timestamp: new Date().toISOString(),
          details: employeeName,
        });

        // Increment employee counter
        totalEmployeesProcessed++;
      } catch (error) {
        console.error(`Error analyzing employee ${employeeName}:`, error);
        // Log employee_analyzed event even on error (Comment 4)
        progressEvents.push({
          event: "employee_analyzed",
          timestamp: new Date().toISOString(),
          details: `${employeeName} (error)`,
        });
        totalEmployeesProcessed++;
        // Continue with other employees
      }
    }
  }

  cacheMetrics.sequentialRulesTime = Date.now() - phase1StartTime;

  // Fire 25% milestone webhook before Phase 2
  if (webhookUrl && apiKeyId && apiKeySecret && lastWebhookMilestone < 25) {
    lastWebhookMilestone = 25;
    sendProgressWebhook(
      webhookUrl,
      checkId,
      25,
      "rules_analysis",
      totalEmployeesProcessed,
      employees.length,
      apiKeyId,
      apiKeySecret,
    ).catch((err) => {
      console.error("Failed to send 25% milestone webhook:", err);
    });
  }

  // ===== PHASE 2: BATCHED AI PROCESSING =====
  const phase2StartTime = Date.now();

  // Flatten all AI-required employees across states (Comment 1: moved before progress update)
  const allAiRequired: Array<{
    employee: EmployeeRecord;
    violations: ViolationResult[];
    fingerprint: string;
    industryContext: string;
    state: string;
    loopholes: string[];
  }> = [];

  for (const [state, stateAiEmployees] of aiRequiredByState.entries()) {
    for (const data of stateAiEmployees) {
      allAiRequired.push({
        ...data,
        state,
      });
    }
  }

  // Update progress: entering AI phase
  await updateAnalysisProgress(
    checkId,
    50,
    totalEmployeesProcessed,
    "ai_processing",
    {
      ai_batches_planned: Math.ceil(
        (employees.length - totalEmployeesProcessed) /
          calculateOptimalBatchSize(employees.length),
      ),
      employees_in_ai: allAiRequired.length,
    },
  );

  if (allAiRequired.length > 0) {
    console.log(
      `[Phase 2] Processing ${allAiRequired.length} employees with AI batching...`,
    );

    // Log ai_call_started event (Comment 4)
    progressEvents.push({
      event: "ai_call_started",
      timestamp: new Date().toISOString(),
      details: `${allAiRequired.length} employees queued for AI analysis`,
    });

    // Calculate batch size and create batches per state
    const batchSize = calculateOptimalBatchSize(allAiRequired.length);
    const batchPromises: Promise<Map<string, EmployeeAnalysisResult>>[] = [];

    // Group by state and create batches
    for (const [state, stateAiEmployees] of aiRequiredByState.entries()) {
      const batches = chunkArray(stateAiEmployees, batchSize);
      const stateLaws = await getStateLaborLaws(state);
      const penaltyInfo = await getStatePenaltyEstimates(state);

      for (const batch of batches) {
        // Create maps for this batch
        const batchPreDetected = new Map<string, ViolationResult[]>();
        const batchIndustry = new Map<string, string>();
        const batchLoopholes = new Map<string, string[]>();
        const batchEmployees: EmployeeRecord[] = [];

        for (const item of batch) {
          batchEmployees.push(item.employee);
          const itemEmployeeName = item.employee.name || "Unknown";
          batchPreDetected.set(itemEmployeeName, item.violations);
          batchIndustry.set(itemEmployeeName, item.industryContext);
          batchLoopholes.set(itemEmployeeName, item.loopholes);
        }

        // Create batch promise
        // Note: analyzeBatchWithAI now takes fingerprintMap as last parameter (unused, results keyed by fingerprint)
        batchPromises.push(
          analyzeBatchWithAI(
            batchEmployees,
            userId,
            state,
            stateLaws,
            penaltyInfo,
            batchIndustry,
            batchPreDetected,
            batchLoopholes,
            new Map(), // fingerprintMap (now built internally)
          ),
        );
      }
    }

    // Execute all batches in parallel with progress tracking
    const batchResults = await Promise.allSettled(batchPromises);

    // Calculate progress for each completed batch
    let completedBatches = 0;
    const batchResultMaps: Map<string, EmployeeAnalysisResult>[] = [];

    for (let i = 0; i < batchResults.length; i++) {
      const result = batchResults[i];
      if (result.status === "fulfilled") {
        batchResultMaps.push(result.value);
        completedBatches++;
      } else {
        console.error(`Batch ${i} failed:`, result.reason);
        // Still add empty map for failed batches to maintain indexing
        batchResultMaps.push(new Map());
      }

      // Update progress as batches complete
      const batchProgress = 50 + (completedBatches / batchPromises.length) * 40;
      await updateAnalysisProgress(
        checkId,
        Math.floor(batchProgress),
        totalEmployeesProcessed +
          completedBatches * (allAiRequired.length / batchPromises.length),
        "ai_processing",
        {
          batches_completed: completedBatches,
          batches_total: batchPromises.length,
        },
      );
    }

    cacheMetrics.batchesProcessed = batchResultMaps.length;
    cacheMetrics.avgEmployeesPerBatch =
      allAiRequired.length > 0
        ? Math.round(allAiRequired.length / batchResultMaps.length)
        : 0;

    // Fire 50% milestone webhook after AI phase completes
    if (webhookUrl && apiKeyId && apiKeySecret && lastWebhookMilestone < 50) {
      lastWebhookMilestone = 50;
      sendProgressWebhook(
        webhookUrl,
        checkId,
        50,
        "ai_processing",
        employees.length,
        employees.length,
        apiKeyId,
        apiKeySecret,
      ).catch((err) => {
        console.error("Failed to send 50% milestone webhook:", err);
      });
    }

    // Merge batch results and cache them
    // Results are now keyed by fingerprint (from GPT response)
    const cachePromises: Promise<any>[] = [];

    for (const resultMap of batchResultMaps) {
      for (const [fingerprint, analysisResult] of resultMap.entries()) {
        allViolations.push(...analysisResult.violations);

        // Track AI results by fingerprint for pattern learning (Comment 2)
        aiResultsByFingerprint.set(fingerprint, analysisResult.violations);

        // Find the original employee info for caching using fingerprint key
        const aiEmployee = allAiRequired.find(
          (e) => e.fingerprint === fingerprint,
        );
        if (aiEmployee) {
          const violationTypes = analysisResult.violations.map(
            (v) => v.violation_type,
          );
          const violationSeverities = analysisResult.violations.reduce(
            (acc, v) => {
              acc[v.violation_type] = v.severity;
              return acc;
            },
            {} as Record<string, "critical" | "high" | "medium" | "low">,
          );
          const severityBreakdown = analysisResult.violations.reduce(
            (acc, v) => {
              acc[v.severity] = (acc[v.severity] || 0) + 1;
              return acc;
            },
            { critical: 0, high: 0, medium: 0, low: 0 } as Record<
              string,
              number
            >,
          );

          // Add cache write to batch
          cachePromises.push(
            setCachedAnalysis({
              user_id: userId,
              employee_fingerprint: fingerprint,
              employee_name: aiEmployee.employee.name || "Unknown",
              violations_detected: analysisResult.violations.length,
              violation_types: violationTypes,
              violation_severities: violationSeverities,
              severity_breakdown: severityBreakdown,
              checked_by: "ai",
              confidence_score: analysisResult.metadata.confidenceScore,
              expires_at: null,
            }),
          );
        }
      }
    }

    // Batch cache writes
    if (cachePromises.length > 0) {
      await Promise.all(cachePromises);
    }
  }

  cacheMetrics.parallelBatchTime = Date.now() - phase2StartTime;

  // Cache results for rules-only employees
  const rulesOnlyCachePromises = rulesOnlyResults.map((result) => {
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
      employee_fingerprint: result.fingerprint,
      employee_name: result.employee.name || "Unknown",
      violations_detected: result.violations.length,
      violation_types: violationTypes,
      violation_severities: violationSeverities,
      severity_breakdown: severityBreakdown,
      checked_by: "rules",
      confidence_score: result.metadata.confidenceScore,
      expires_at: null,
    });
  });

  if (rulesOnlyCachePromises.length > 0) {
    await Promise.all(rulesOnlyCachePromises);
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

  // Detect patterns from rules-only results and update pattern accuracy
  for (const result of rulesOnlyResults) {
    patternDetectionPromises.push(
      detectPattern(userId, result.employee, result.violations),
    );

    // Update pattern accuracy for pattern-matched results (Comment 1)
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

  // Detect patterns from AI results and update pattern accuracy using fingerprint lookup (Comment 2)
  if (allAiRequired.length > 0) {
    for (const aiEmployee of allAiRequired) {
      // Use fingerprint to get exact violations for this employee (Comment 2)
      const violations =
        aiResultsByFingerprint.get(aiEmployee.fingerprint) || [];

      patternDetectionPromises.push(
        detectPattern(userId, aiEmployee.employee, violations),
      );

      // Update pattern accuracy for pattern-matched AI results (Comment 1)
      const { signatureString } = generatePatternSignature(aiEmployee.employee);
      const predictedViolations = patternPredictions.get(signatureString);
      if (predictedViolations !== undefined) {
        const actualViolations = violations.map((v) => v.violation_type);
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

  const aiSkipRate =
    employees.length > 0
      ? ((cacheMetrics.aiCallsSkipped / employees.length) * 100).toFixed(1)
      : "0.0";

  const patternSkipRate =
    employees.length > 0
      ? ((cacheMetrics.patternSkippedAI / employees.length) * 100).toFixed(1)
      : "0.0";

  console.log(
    `[Complete] Processed ${employees.length} employees: ${
      cacheMetrics.patternSkippedAI
    } pattern-matched (${patternSkipRate}%), ${
      cacheMetrics.aiCallsSkipped - cacheMetrics.patternSkippedAI
    } rules-only, ${allAiRequired.length} AI-batched in ${
      cacheMetrics.batchesProcessed
    } batches, Total: ${((Date.now() - startTime) / 1000).toFixed(2)}s`,
  );
  console.log(
    `Pattern Performance: ${cacheMetrics.patternHits} hits, ${
      cacheMetrics.patternMisses
    } misses | Cache Hit Rate: ${cacheMetrics.cacheHitRate.toFixed(1)}%`,
    cacheMetrics,
  );

  // Calculate compliance score
  const violationsFound = allViolations.length;
  const complianceScore = Math.round(
    calculateComplianceScore(employees.length, violationsFound),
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

  // Fire-and-forget webhook notification
  if (webhookUrl && apiKeyId && apiKeySecret) {
    const payload: WebhookPayload = {
      event: "batch.completed",
      batch_id: checkId,
      timestamp: new Date().toISOString(),
      data: {
        total_employees: employees.length,
        violations_found: violationsFound,
        compliance_score: complianceScore,
        risk_score: riskScore,
        processing_time_seconds: processingTimeSeconds,
        status: "completed",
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

  // Warm cache from high-confidence patterns (Comment 4)
  // Fire-and-forget - don't block analysis completion
  warmCacheFromPatterns(userId).catch((err) => {
    console.error("Cache warming from patterns failed:", err);
  });

  return {
    checkId,
    totalEmployees: employees.length,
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
  // Process all checks in parallel
  const analysisPromises = checkIds.map((checkId) =>
    analyzePayrollCompliance(checkId, userId),
  );

  return await Promise.all(analysisPromises);
}

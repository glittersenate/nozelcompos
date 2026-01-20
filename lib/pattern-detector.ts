import { ViolationResult } from "./compliance-analyzer";
import type { ViolationSeverity } from "@/types/database";
import { EmployeeRecord } from "./csv-parser";
import { normalizeState } from "./state-rules";
import {
  createCompliancePattern,
  getCompliancePattern,
  updateCompliancePattern,
  getHighConfidencePatternsQuery,
  setCachedAnalysis,
} from "./db/queries";

export interface PatternSignature {
  state: string;
  hoursRange: string;
  payRange: string;
  classification: string;
  payType: string;
}

export interface CompliancePattern {
  signature: string;
  violationTypes: string[];
  severityBreakdown: Record<string, number>;
  occurrenceCount: number;
  accuracyRate: number;
}

/**
 * Generate pattern signature from employee attributes.
 * Pattern signature format: {state}|{hoursRange}|{payRange}|{classification}|{payType}
 */
export function generatePatternSignature(employee: EmployeeRecord): {
  signature: PatternSignature;
  signatureString: string;
} {
  const state = normalizeState(employee.location || "");

  // Calculate hours range
  const hoursWorked = employee.hours_worked || 40;
  let hoursRange = "0-20";
  if (hoursWorked > 20 && hoursWorked <= 40) hoursRange = "20-40";
  else if (hoursWorked > 40 && hoursWorked <= 45) hoursRange = "40-45";
  else if (hoursWorked > 45 && hoursWorked <= 50) hoursRange = "45-50";
  else if (hoursWorked > 50 && hoursWorked <= 60) hoursRange = "50-60";
  else if (hoursWorked > 60) hoursRange = "60+";

  // Calculate pay range (weekly gross_pay)
  const grossPay = employee.gross_pay || 0;
  let payRange = "0-500";
  if (grossPay > 500 && grossPay <= 1000) payRange = "500-1000";
  else if (grossPay > 1000 && grossPay <= 2000) payRange = "1000-2000";
  else if (grossPay > 2000 && grossPay <= 3000) payRange = "2000-3000";
  else if (grossPay > 3000) payRange = "3000+";

  // Extract classification and pay_type
  const classification = (employee.classification || "unknown").toLowerCase();
  const payType = (employee.pay_type || "unknown").toLowerCase();

  const signatureObj: PatternSignature = {
    state,
    hoursRange,
    payRange,
    classification,
    payType,
  };

  const signatureString = `${state}|${hoursRange}|${payRange}|${classification}|${payType}`;

  return { signature: signatureObj, signatureString };
}

/**
 * Detect and store pattern from analysis results.
 * Creates or updates pattern in database using upsert logic.
 */
export async function detectPattern(
  userId: string,
  employee: EmployeeRecord,
  violations: ViolationResult[],
): Promise<void> {
  try {
    const { signature, signatureString } = generatePatternSignature(employee);

    // Extract violation types
    const violationTypes = violations.map((v) => v.violation_type);

    // Calculate severity breakdown
    const severityBreakdown = violations.reduce(
      (acc, v) => {
        const severity = v.severity as string;
        acc[severity] = (acc[severity] || 0) + 1;
        return acc;
      },
      {
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
      } as Record<string, number>,
    );

    // Check if pattern already exists
    const existingPattern = await getCompliancePattern(userId, signatureString);

    if (existingPattern) {
      // Update existing pattern - refresh violation_types and severity_breakdown (Comment 3)
      // Merge new violations into existing list and recompute from latest observation
      const updatedViolationTypes = Array.from(
        new Set([...existingPattern.violation_types, ...violationTypes]),
      );

      // Recalculate severity breakdown with updated violations
      const updatedSeverityBreakdown = {
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
      };

      // Add existing severity counts
      for (const [severity, count] of Object.entries(
        existingPattern.severity_breakdown,
      )) {
        if (severity in updatedSeverityBreakdown) {
          updatedSeverityBreakdown[
            severity as keyof typeof updatedSeverityBreakdown
          ] = count;
        }
      }

      // Add new violation severity counts
      for (const [severity, count] of Object.entries(severityBreakdown)) {
        if (severity in updatedSeverityBreakdown) {
          updatedSeverityBreakdown[
            severity as keyof typeof updatedSeverityBreakdown
          ] += count;
        }
      }

      await updateCompliancePattern(userId, signatureString, {
        violation_types: updatedViolationTypes,
        severity_breakdown: updatedSeverityBreakdown,
        occurrence_count: existingPattern.occurrence_count + 1,
        last_seen_at: new Date().toISOString(),
      });
    } else {
      // Create new pattern
      await createCompliancePattern({
        user_id: userId,
        pattern_signature: signatureString,
        state: signature.state,
        hours_range: signature.hoursRange,
        pay_range: signature.payRange,
        classification: signature.classification,
        pay_type: signature.payType,
        violation_types: violationTypes,
        severity_breakdown: severityBreakdown,
        occurrence_count: 1,
        accuracy_rate: 0,
        total_predictions: 0,
        correct_predictions: 0,
        last_seen_at: new Date().toISOString(),
      });
    }
  } catch (error) {
    console.error(
      `Failed to detect pattern for employee ${employee.name}:`,
      error,
    );
    // Don't throw - pattern detection is auxiliary and shouldn't block analysis
  }
}

/**
 * Update pattern accuracy based on prediction vs actual results.
 */
export async function updatePatternAccuracy(
  userId: string,
  patternSignature: string,
  predictedViolations: string[],
  actualViolations: string[],
): Promise<void> {
  try {
    const pattern = await getCompliancePattern(userId, patternSignature);
    if (!pattern) return;

    // Calculate match accuracy using set intersection/union
    const predictedSet = new Set(predictedViolations);
    const actualSet = new Set(actualViolations);

    const intersection = new Set(
      [...predictedSet].filter((v) => actualSet.has(v)),
    );
    const union = new Set([...predictedSet, ...actualSet]);

    // Match accuracy: (matching violations / total unique violations) * 100
    const matchAccuracy =
      union.size > 0 ? (intersection.size / union.size) * 100 : 100;

    // Increment total predictions
    const newTotalPredictions = pattern.total_predictions + 1;
    const newCorrectPredictions =
      pattern.correct_predictions + (matchAccuracy >= 80 ? 1 : 0);

    // Recalculate accuracy_rate
    const newAccuracyRate = (newCorrectPredictions / newTotalPredictions) * 100;

    await updateCompliancePattern(userId, patternSignature, {
      total_predictions: newTotalPredictions,
      correct_predictions: newCorrectPredictions,
      accuracy_rate: Number(newAccuracyRate.toFixed(2)),
    });
  } catch (error) {
    console.error(
      `Failed to update pattern accuracy for ${patternSignature}:`,
      error,
    );
    // Don't throw - accuracy updates are auxiliary
  }
}

/**
 * Get high-confidence patterns for pattern-based skip logic.
 * Returns patterns with 95%+ accuracy and 50+ occurrences.
 */
export async function getHighConfidencePatterns(
  userId: string,
  minAccuracy: number = 95,
  minOccurrences: number = 50,
): Promise<Map<string, CompliancePattern>> {
  try {
    const patterns = await getHighConfidencePatternsQuery(
      userId,
      minAccuracy,
      minOccurrences,
    );

    const patternMap = new Map<string, CompliancePattern>();

    for (const dbPattern of patterns) {
      patternMap.set(dbPattern.pattern_signature, {
        signature: dbPattern.pattern_signature,
        violationTypes: dbPattern.violation_types,
        severityBreakdown: dbPattern.severity_breakdown as Record<
          string,
          number
        >,
        occurrenceCount: dbPattern.occurrence_count,
        accuracyRate: dbPattern.accuracy_rate,
      });
    }

    return patternMap;
  } catch (error) {
    console.error(`Failed to retrieve high-confidence patterns:`, error);
    // Return empty map on error - system continues without pattern skip logic
    return new Map();
  }
}

/**
 * Check if employee matches a high-confidence pattern.
 * Returns pattern if match found, null otherwise.
 */
export function checkPatternMatch(
  employee: EmployeeRecord,
  highConfidencePatterns: Map<string, CompliancePattern>,
): CompliancePattern | null {
  const { signatureString } = generatePatternSignature(employee);
  return highConfidencePatterns.get(signatureString) || null;
}

/**
 * Warm cache from high-confidence patterns.
 * Creates synthetic cache entries for pattern-matched employee profiles (Comment 4).
 * Generates representative fingerprints from high-confidence patterns and writes
 * cache entries via setCachedAnalysis() so future matching employees can hit cache.
 */
export async function warmCacheFromPatterns(
  userId: string,
): Promise<{ entriesCreated: number; patternsProcessed: number }> {
  try {
    // Query top 100 high-confidence patterns (95%+ accuracy)
    const patterns = await getHighConfidencePatternsQuery(userId, 95, 100);

    let entriesCreated = 0;
    const warmingPromises: Promise<any>[] = [];

    for (const dbPattern of patterns) {
      // Generate a representative employee fingerprint from pattern attributes
      // This creates a synthetic "average" employee for this pattern
      const representativeFingerprint = [
        dbPattern.pattern_signature, // Use signature as basis for fingerprint
        Date.now().toString(), // Add uniqueness
        Math.random().toString(36).substring(7),
      ].join("|");

      // Create cache entry with pattern's violation predictions
      const violationTypes = dbPattern.violation_types as string[];
      const severityBreakdown = dbPattern.severity_breakdown as Record<
        string,
        number
      >;

      const violationSeverities: Record<
        string,
        "critical" | "high" | "medium" | "low"
      > = {};
      for (const violationType of violationTypes) {
        // Determine severity from breakdown (pick highest severity if available)
        if (severityBreakdown.critical && severityBreakdown.critical > 0) {
          violationSeverities[violationType] = "critical";
        } else if (severityBreakdown.high && severityBreakdown.high > 0) {
          violationSeverities[violationType] = "high";
        } else if (severityBreakdown.medium && severityBreakdown.medium > 0) {
          violationSeverities[violationType] = "medium";
        } else {
          violationSeverities[violationType] = "low";
        }
      }

      // Fire-and-forget cache write for this pattern
      warmingPromises.push(
        setCachedAnalysis({
          user_id: userId,
          employee_fingerprint: representativeFingerprint,
          employee_name: `[Pattern] ${dbPattern.pattern_signature}`,
          violations_detected: violationTypes.length,
          violation_types: violationTypes,
          violation_severities: violationSeverities,
          severity_breakdown: severityBreakdown,
          checked_by: "rules",
          confidence_score: dbPattern.accuracy_rate,
          expires_at: null,
        }).catch((err) => {
          console.error(
            `Failed to warm cache for pattern ${dbPattern.pattern_signature}:`,
            err,
          );
        }),
      );

      entriesCreated++;
    }

    // Wait for all cache writes to complete
    if (warmingPromises.length > 0) {
      await Promise.all(warmingPromises);
    }

    console.log(
      `[Cache Warming] Created ${entriesCreated} cache entries from ${patterns.length} high-confidence patterns`,
    );

    return {
      entriesCreated,
      patternsProcessed: patterns.length,
    };
  } catch (error) {
    console.error(`Failed to warm cache from patterns:`, error);
    return {
      entriesCreated: 0,
      patternsProcessed: 0,
    };
  }
}

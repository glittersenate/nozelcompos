/**
 * Correction Workflow Orchestrator for Compliance Copilot
 *
 * Coordinates the multi-step correction generation process:
 * 1. Transform violations to corrections
 * 2. Aggregate by employee
 * 3. Calculate preview statistics
 * 4. Generate CSV and email outputs
 */

import type { Violation } from "@/types/database";
import type { PayrollCorrection } from "@/lib/correction-model";
import type { PayrollSystem } from "@/lib/payroll-adapters/index";
import type { ParsedIntent } from "@/lib/copilot/intent-parser";
import {
  generateCorrectionsFromViolations,
  aggregateCorrections,
} from "@/lib/correction-model";
import { getAdapter, isValidPayrollSystem } from "@/lib/payroll-adapters/index";
import { createCopilotAction } from "@/lib/db/queries";
import { generateEmailTemplates } from "@/lib/copilot/email-templates";
import type { ViolationResult } from "@/lib/compliance-analyzer";

export interface CorrectionWorkflowInput {
  analysisId: string;
  violations: Violation[];
  payrollSystem?: PayrollSystem;
  state?: string;
  violationType?: string;
}

export interface CorrectionWorkflowOptions {
  existingActionId?: string;
  persistAction?: boolean;
  commandText?: string;
  parsedIntent?: ParsedIntent;
}

export interface CorrectionPreview {
  employeeCount: number;
  totalAdjustment: number;
  breakdown: Record<string, number>;
  violationCount: number;
  state: string;
  violationType: string;
}

export interface CorrectionWorkflowOutput {
  preview: CorrectionPreview;
  /** May be undefined when `persistAction: false` — some callers (e.g. the
   * export_corrections chat tool) just want the CSV/email outputs and don't
   * need a copilot_actions DB row to be created. */
  actionId?: string;
  generateCSV: (payrollSystem: PayrollSystem) => Promise<string>;
  generateEmails: () => Promise<EmailTemplate[]>;
}

export interface EmailTemplate {
  employeeName: string;
  employeeId: string;
  subject: string;
  body: string;
  corrections: Array<{
    type: string;
    amount: number;
    description: string;
  }>;
  totalAmount: number;
}

/**
 * Categorize violation type for breakdown statistics
 */
function categorizeViolationType(violationType: string): string {
  const normalized = violationType.toLowerCase();

  if (normalized.includes("overtime") || normalized.includes("ot")) {
    return "overtime";
  }
  if (
    normalized.includes("meal") ||
    normalized.includes("rest") ||
    normalized.includes("break")
  ) {
    return "meal_rest_break";
  }
  if (
    normalized.includes("waiting") ||
    normalized.includes("final_wages") ||
    normalized.includes("final wages")
  ) {
    return "waiting_time";
  }
  if (
    normalized.includes("paystub") ||
    normalized.includes("pay_stub") ||
    normalized.includes("wage_statement")
  ) {
    return "paystub";
  }
  if (
    normalized.includes("classification") &&
    !normalized.includes("misclassification")
  ) {
    return "classification";
  }
  if (
    normalized.includes("misclassification") ||
    normalized.includes("exempt")
  ) {
    return "misclassification";
  }
  if (
    normalized.includes("deduction") ||
    normalized.includes("uniform") ||
    normalized.includes("equipment")
  ) {
    return "deductions";
  }
  if (normalized.includes("sick")) {
    return "sick_leave";
  }
  if (normalized.includes("piece")) {
    return "piece_rate";
  }
  if (normalized.includes("split")) {
    return "split_shift";
  }
  if (normalized.includes("minimum") || normalized.includes("wage")) {
    return "minimum_wage";
  }

  return normalized;
}

/**
 * Extract state from violation (cached from violation-query logic)
 */
function extractStateFromViolation(violation: Violation): string | null {
  const citation = violation.law_citation || "";
  if (
    citation.startsWith("CA Labor Code") ||
    citation.startsWith("IWC Wage Order")
  ) {
    return "CA";
  }

  const text = [
    violation.description || "",
    violation.current_value || "",
    violation.required_value || "",
    violation.law_citation || "",
  ]
    .join(" ")
    .toUpperCase();

  if (
    /\bCALIFORNIA\b/i.test(text) ||
    /\bCA\b/i.test(text) ||
    /\bCA\.(?!\w)/i.test(text)
  ) {
    return "CA";
  }

  return null;
}

/**
 * Cast Violation to ViolationResult for correction model
 */
function violationToViolationResult(violation: Violation): ViolationResult {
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
    industry_context: violation.industry_context,
    detected_loopholes: [],
  };
}

/**
 * Build breakdown statistics by violation type
 */
function buildBreakdown(violations: Violation[]): Record<string, number> {
  const breakdown: Record<string, number> = {};

  violations.forEach((v) => {
    const category = categorizeViolationType(v.violation_type);
    breakdown[category] = (breakdown[category] || 0) + 1;
  });

  return breakdown;
}

/**
 * Count unique employees from violations
 */
function countEmployees(violations: Violation[]): number {
  const employees = new Set(violations.map((v) => v.employee_name));
  return employees.size;
}

/**
 * Extract state from violations (use first valid state found)
 */
function extractState(violations: Violation[]): string {
  for (const v of violations) {
    const state = extractStateFromViolation(v);
    if (state) return state;
  }
  return "Unknown";
}

/**
 * Extract violation type from violations (use first categorized type)
 */
function extractViolationType(violations: Violation[]): string {
  for (const v of violations) {
    const type = categorizeViolationType(v.violation_type);
    if (type) return type;
  }
  return "unknown";
}

/**
 * Main workflow orchestrator function
 * Coordinates correction generation and creates workflow output
 */
export async function createCorrectionWorkflow(
  input: CorrectionWorkflowInput,
  userId: string,
  options?: CorrectionWorkflowOptions,
): Promise<CorrectionWorkflowOutput> {
  const { analysisId, violations } = input;

  // Transform violations to corrections using canonical model
  const violationResults = violations.map(violationToViolationResult);
  const corrections = generateCorrectionsFromViolations(violationResults);
  const aggregatedCorrections = aggregateCorrections(corrections);

  // Calculate preview statistics
  const totalAdjustment = aggregatedCorrections.reduce(
    (sum, c) => sum + c.amount,
    0,
  );
  const breakdown = buildBreakdown(violations);
  const employeeCount = countEmployees(violations);
  const state = input.state ?? extractState(violations);
  const violationType = input.violationType ?? extractViolationType(violations);

  // Create preview object
  const preview: CorrectionPreview = {
    employeeCount,
    totalAdjustment: Math.round(totalAdjustment * 100) / 100,
    breakdown,
    violationCount: violations.length,
    state,
    violationType,
  };

  const shouldPersist = options?.persistAction !== false;
  const defaultCommandText = `Generate corrections for ${state} ${violationType} violations`;
  const defaultParsedIntent: ParsedIntent = {
    type: "fix",
    state,
    violationType,
    action: "fix",
    confidence: 0.95,
    rawCommand: `Fix ${violationType} violations for ${state} employees`,
  };

  let actionId = options?.existingActionId;

  if (shouldPersist) {
    const actionRecord = await createCopilotAction({
      user_id: userId,
      analysis_id: analysisId,
      command_text: options?.commandText ?? defaultCommandText,
      parsed_intent: options?.parsedIntent ?? defaultParsedIntent,
      violations_count: violations.length,
      total_adjustment_amount: preview.totalAdjustment,
      action_taken: null,
    });

    actionId = actionRecord.id;
  }

  // Define CSV generator (lazy execution)
  const generateCSV = async (payrollSystem: PayrollSystem): Promise<string> => {
    if (!isValidPayrollSystem(payrollSystem)) {
      throw new Error(`Invalid payroll system: ${payrollSystem}`);
    }

    const adapter = getAdapter(payrollSystem);
    const csv = adapter.transformCorrections(aggregatedCorrections);

    return csv;
  };

  // Define email generator (lazy execution)
  const generateEmails = async (): Promise<EmailTemplate[]> => {
    return generateEmailTemplates(aggregatedCorrections);
  };

  return {
    preview,
    actionId,
    generateCSV,
    generateEmails,
  };
}

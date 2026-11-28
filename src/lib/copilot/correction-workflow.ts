/**
 * Correction Workflow Orchestrator for Compliance Copilot (India)
 *
 * 1. Transform violations to generic corrections
 * 2. Aggregate by employee + component
 * 3. Build a preview
 * 4. Lazily generate CSV / email outputs through the generic payroll export
 */

import type { Violation } from "@/types/database";
import type {
  PayrollCorrection,
  CorrectionViolation,
} from "@/lib/correction-model";
import type { PayrollSystem } from "@/engines/payroll/exports/generic";
import {
  getAdapter,
  isValidPayrollSystem,
} from "@/engines/payroll/exports/generic";
import type { ParsedIntent } from "@/lib/copilot/intent-parser";
import {
  generateCorrectionsFromViolations,
  aggregateCorrections,
} from "@/lib/correction-model";
import { createCopilotAction } from "@/lib/db/queries";
import { generateEmailTemplates } from "@/lib/copilot/email-templates";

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
  /** Undefined when `persistAction: false` (e.g. ad-hoc CSV exports). */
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

/** Categorize an India violation type for preview breakdowns. */
export function categorizeViolationType(violationType: string): string {
  const normalized = violationType.toLowerCase().trim();
  if (
    [
      "pf_shortfall",
      "esi_shortfall",
      "tds_shortfall",
      "gratuity_shortfall",
      "bonus_shortfall",
      "minimum_wage",
      "working_hours",
      "recordkeeping",
    ].includes(normalized)
  ) {
    return normalized;
  }
  if (/provident|\bpf\b|\bepf\b/.test(normalized)) return "pf_shortfall";
  if (/\besi\b|employees? state insurance/.test(normalized)) return "esi_shortfall";
  if (/\btds\b|tax deducted/.test(normalized)) return "tds_shortfall";
  if (normalized.includes("gratuity")) return "gratuity_shortfall";
  if (normalized.includes("bonus")) return "bonus_shortfall";
  if (/minimum.?wage|\bwage\b/.test(normalized)) return "minimum_wage";
  if (/working.?hours|overtime|\bhours\b/.test(normalized)) return "working_hours";
  if (/record|payslip|paystub/.test(normalized)) return "recordkeeping";
  return normalized;
}

/** DB violations are structurally compatible with the correction model input. */
function toCorrectionViolation(violation: Violation): CorrectionViolation {
  return violation as CorrectionViolation;
}

function buildBreakdown(violations: Violation[]): Record<string, number> {
  const breakdown: Record<string, number> = {};
  violations.forEach((v) => {
    const category = categorizeViolationType(v.violation_type);
    breakdown[category] = (breakdown[category] || 0) + 1;
  });
  return breakdown;
}

function countEmployees(violations: Violation[]): number {
  return new Set(violations.map((v) => v.employee_name)).size;
}

function extractViolationType(violations: Violation[]): string {
  for (const v of violations) {
    const type = categorizeViolationType(v.violation_type);
    if (type) return type;
  }
  return "unknown";
}

/** Run the correction generation workflow. */
export async function createCorrectionWorkflow(
  input: CorrectionWorkflowInput,
  userId: string,
  options?: CorrectionWorkflowOptions,
): Promise<CorrectionWorkflowOutput> {
  const { analysisId, violations } = input;

  const corrections: PayrollCorrection[] = aggregateCorrections(
    generateCorrectionsFromViolations(violations.map(toCorrectionViolation)),
  );

  const totalAdjustment = corrections.reduce((sum, c) => sum + c.amount, 0);
  const breakdown = buildBreakdown(violations);
  const employeeCount = countEmployees(violations);
  // India is the default jurisdiction; callers may pass a specific state.
  const state = input.state?.trim() || "India";
  const violationType = input.violationType ?? extractViolationType(violations);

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

  const generateCSV = async (payrollSystem: PayrollSystem): Promise<string> => {
    if (!isValidPayrollSystem(payrollSystem)) {
      throw new Error(`Invalid payroll system: ${payrollSystem}`);
    }
    return getAdapter(payrollSystem).transformCorrections(corrections);
  };

  const generateEmails = async (): Promise<EmailTemplate[]> =>
    generateEmailTemplates(corrections);

  return { preview, actionId, generateCSV, generateEmails };
}

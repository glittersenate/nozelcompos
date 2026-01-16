import { openai, GPT_MODEL } from "./openai";
import { perplexity } from "./perplexity";
import {
  getComplianceCheck,
  updateComplianceCheck,
  createViolations,
} from "./db/queries";
import type { EmployeeRecord } from "./csv-parser";
import type { ViolationInsert } from "@/types/database";
import { calculateComplianceScore } from "./db/utils";
import { sendWebhookWithRetry } from "@/lib/webhook-sender";
import type { WebhookPayload } from "@/types/api";
import {
  checkMinWageViolation,
  checkOvertimeViolation,
  checkMealRestBreakViolation,
  checkExemptClassification,
  checkPieceRateCompliance,
  checkPieceRateRestBreakCompliance,
  detectCommonLoopholes,
  normalizeState,
} from "./state-rules";
import { getIndustryContext, getIndustryRedFlags } from "./industry-rules";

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

export interface AnalysisResult {
  checkId: string;
  totalEmployees: number;
  violationsFound: number;
  complianceScore: number;
  processingTimeSeconds: number;
}

// Cache for state laws to avoid duplicate API calls
const stateLawsCache = new Map<string, string>();
const statePenaltiesCache = new Map<string, string>();

export async function getStateLaborLaws(state: string): Promise<string> {
  const cacheKey = state.toUpperCase();

  // Check cache first
  if (stateLawsCache.has(cacheKey)) {
    return stateLawsCache.get(cacheKey)!;
  }

  try {
    const query = `${state} labor law 2025 minimum wage overtime requirements employee classification rules current regulations`;
    const laws = await perplexity.search(query);

    // Cache the result
    stateLawsCache.set(cacheKey, laws);

    return laws;
  } catch (error) {
    console.error(`Failed to fetch laws for ${state}:`, error);
    // Return empty string to allow GPT-4 to use general knowledge as fallback
    return `Unable to fetch real-time laws for ${state}. Using general labor law knowledge.`;
  }
}

export async function getStatePenaltyEstimates(state: string): Promise<string> {
  const cacheKey = state.toUpperCase();

  // Check cache first
  if (statePenaltiesCache.has(cacheKey)) {
    return statePenaltiesCache.get(cacheKey)!;
  }

  try {
    const query = `${state} labor law violation penalties fines 2025 minimum wage violations overtime violations misclassification penalties fine amounts`;
    const penalties = await perplexity.search(query);

    // Cache the result
    statePenaltiesCache.set(cacheKey, penalties);

    return penalties;
  } catch (error) {
    console.error(`Failed to fetch penalties for ${state}:`, error);
    return `Unable to fetch penalty information for ${state}.`;
  }
}

export async function analyzeSingleEmployee(
  employee: EmployeeRecord,
  stateLaws: string,
  penaltyInfo: string
): Promise<ViolationResult[]> {
  // Step 1: Normalize state and run rule-based pre-checks
  const state = normalizeState(employee.location);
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
    2024
  );
  if (exemptMisclassification)
    preDetectedViolations.push(exemptMisclassification);

  const pieceRateViolation = checkPieceRateCompliance(employee, state, 2024);
  if (pieceRateViolation) preDetectedViolations.push(pieceRateViolation);

  const pieceRateRestBreakViolation = checkPieceRateRestBreakCompliance(
    employee,
    state
  );
  if (pieceRateRestBreakViolation)
    preDetectedViolations.push(pieceRateRestBreakViolation);

  // Step 2: Loophole detection
  const detectedLoopholes = detectCommonLoopholes(employee, state, 2024);

  // Step 3: Industry context
  const industryContext = getIndustryContext(employee.industry || "", state);
  const industryRedFlags = getIndustryRedFlags(employee.industry || "");

  // Step 4: GPT-4 analysis with enhanced prompt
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

Return ONLY valid JSON in this exact format:
{
  "violations": [
    {
      "type": "minimum_wage" | "overtime" | "misclassification" | "meal_rest_break" | "wage_theft" | "tip_credit_abuse" | "exempt_misclassification" | "piece_rate_minimum_wage" | "commission_below_minimum",
      "severity": "critical" | "high" | "medium" | "low",
      "description": "Clear explanation of the violation",
      "law_citation": "Specific law reference (e.g., CA Labor Code §510)",
      "penalty_estimate": "Estimated penalty range (e.g., $100-$500 per violation)",
      "current_value": "Current situation (e.g., Paid $14/hr)",
      "required_value": "Legal requirement (e.g., CA minimum wage $16.90/hr)",
      "suggested_fix": "Step-by-step correction instructions"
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
      temperature: 0.1,
      response_format: { type: "json_object" },
    });

    const responseContent = completion.choices[0].message.content;
    if (!responseContent) {
      throw new Error("Empty response from GPT-4");
    }

    const result = JSON.parse(responseContent);
    if (!result.violations || !Array.isArray(result.violations)) {
      console.error("Invalid GPT-4 response format:", result);
      return preDetectedViolations;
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
            "loophole_exploitation"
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

    return allViolations;
  } catch (error) {
    console.error(`Failed to analyze employee ${employee.name}:`, error);
    return preDetectedViolations;
  }
}

export async function analyzePayrollCompliance(
  checkId: string,
  userId: string,
  webhookUrl?: string,
  apiKeyId?: string,
  apiKeySecret?: string
): Promise<AnalysisResult> {
  const startTime = Date.now();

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
    const state = employee.location.toUpperCase();
    if (!employeesByState.has(state)) {
      employeesByState.set(state, []);
    }
    employeesByState.get(state)!.push(employee);
  }

  // Analyze employees by state
  const allViolations: ViolationResult[] = [];

  for (const [state, stateEmployees] of employeesByState.entries()) {
    console.log(`Analyzing ${stateEmployees.length} employees in ${state}...`);

    // Fetch laws and penalties once per state
    const stateLaws = await getStateLaborLaws(state);
    const penaltyInfo = await getStatePenaltyEstimates(state);

    // Analyze each employee in this state
    for (const employee of stateEmployees) {
      try {
        const violations = await analyzeSingleEmployee(
          employee,
          stateLaws,
          penaltyInfo
        );
        allViolations.push(...violations);
      } catch (error) {
        console.error(`Error analyzing employee ${employee.name}:`, error);
        // Continue with other employees
      }
    }
  }

  // Calculate compliance score
  const violationsFound = allViolations.length;
  const complianceScore = calculateComplianceScore(
    employees.length,
    violationsFound
  );
  const processingTimeSeconds = Number(
    ((Date.now() - startTime) / 1000).toFixed(2)
  );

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

  // Update compliance check with results
  await updateComplianceCheck(checkId, {
    violations_found: violationsFound,
    compliance_score: complianceScore,
    processing_time_seconds: processingTimeSeconds,
    violations: {
      total: violationsFound,
      by_severity: allViolations.reduce((acc, v) => {
        acc[v.severity] = (acc[v.severity] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
    },
  });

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
          checkId
        )
      )
      .catch(() => {});
  }

  return {
    checkId,
    totalEmployees: employees.length,
    violationsFound,
    complianceScore,
    processingTimeSeconds,
  };
}

export async function analyzeBatchCompliance(
  checkIds: string[],
  userId: string
): Promise<AnalysisResult[]> {
  // Process all checks in parallel
  const analysisPromises = checkIds.map((checkId) =>
    analyzePayrollCompliance(checkId, userId)
  );

  return await Promise.all(analysisPromises);
}

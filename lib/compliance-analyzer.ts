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
  const prompt = `You are a US labor law compliance expert. Analyze this employee record for violations.

CURRENT LAWS (as of 2025):
${stateLaws}

PENALTY & FINE INFORMATION:
${penaltyInfo}

EMPLOYEE DATA:
- Name: ${employee.name}
- Location: ${employee.location}
- Hours Worked: ${employee.hours_worked}
- Gross Pay: $${employee.gross_pay}
- Hourly Rate: ${employee.hourly_rate ? `$${employee.hourly_rate}` : "N/A"}
- Salary: ${employee.salary ? `$${employee.salary}` : "N/A"}
- Classification: ${employee.classification || "Unknown"}

Check for violations:
1. Minimum wage compliance (check state-specific minimum wage)
2. Overtime pay (>40 hours requires 1.5x pay)
3. Employee misclassification (contractor vs employee indicators)

Return ONLY valid JSON in this exact format:
{
  "violations": [
    {
      "type": "minimum_wage" | "overtime" | "misclassification",
      "severity": "critical" | "high" | "medium" | "low",
      "description": "Clear explanation of the violation",
      "law_citation": "Specific law reference (e.g., CA Labor Code §1182.12)",
      "penalty_estimate": "Estimated penalty range (e.g., $100-$500 per violation)",
      "current_value": "Current situation (e.g., Paid $14/hr)",
      "required_value": "Legal requirement (e.g., CA minimum wage $16/hr)",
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
      return [];
    }

    // Add employee name to each violation
    return result.violations.map((v: any) => ({
      employee_name: employee.name,
      violation_type: v.type || "unknown",
      severity: v.severity || "medium",
      description: v.description || "Violation detected",
      law_citation: v.law_citation || null,
      penalty_estimate: v.penalty_estimate || null,
      current_value: v.current_value || null,
      required_value: v.required_value || null,
      suggested_fix: v.suggested_fix || null,
    }));
  } catch (error) {
    console.error(`Failed to analyze employee ${employee.name}:`, error);
    // Return empty array to continue processing other employees
    return [];
  }
}

export async function analyzePayrollCompliance(
  checkId: string,
  userId: string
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

  return {
    checkId,
    totalEmployees: employees.length,
    violationsFound,
    complianceScore,
    processingTimeSeconds,
  };
}

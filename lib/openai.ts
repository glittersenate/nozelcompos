import OpenAI from "openai";

if (!process.env.OPENAI_API_KEY) {
  throw new Error("OPENAI_API_KEY environment variable is not set");
}

export const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export const GPT_MODEL = "gpt-4o";
/**
 * Build batch compliance analysis prompt for multiple employees.
 * Each employee is keyed by fingerprint to avoid duplicate name collisions.
 */
export function buildBatchCompliancePrompt(
  state: string,
  stateLaws: string,
  penaltyInfo: string,
  employeesData: Array<{
    employee_id: string; // Fingerprint as stable unique identifier
    name: string;
    location: string;
    industry: string | undefined;
    hours_worked: number;
    gross_pay: number;
    hourly_rate?: number;
    salary?: number;
    classification?: string;
    job_title?: string;
    pay_type?: string;
    preDetectedViolations: Array<{
      violation_type: string;
      severity: "critical" | "high" | "medium" | "low";
      description: string;
    }>;
    industryContext: string;
    loopholes: string[];
  }>
): string {
  const employeesSection = employeesData
    .map((emp) => {
      const preDetected =
        emp.preDetectedViolations.length > 0
          ? JSON.stringify(
              emp.preDetectedViolations.map((v) => ({
                type: v.violation_type,
                severity: v.severity,
                description: v.description,
              })),
              null,
              2
            )
          : "None";

      const loopholes =
        emp.loopholes.length > 0 ? emp.loopholes.join(", ") : "None";

      return `EMPLOYEE ID: ${emp.employee_id}
NAME: ${emp.name}
LOCATION: ${emp.location}
INDUSTRY: ${emp.industry || "Unknown"}
HOURS WORKED: ${emp.hours_worked}
GROSS PAY: $${emp.gross_pay}
HOURLY RATE: ${emp.hourly_rate ? `$${emp.hourly_rate}` : "N/A"}
SALARY: ${emp.salary ? `$${emp.salary}` : "N/A"}
CLASSIFICATION: ${emp.classification || "Unknown"}
JOB TITLE: ${emp.job_title || "Unknown"}
PAY TYPE: ${emp.pay_type || "hourly (assumed)"}
INDUSTRY CONTEXT: ${emp.industryContext || "Not specified"}
PRE-DETECTED VIOLATIONS: ${preDetected}
DETECTED LOOPHOLES: ${loopholes}
---`;
    })
    .join("\n\n");

  return `You are a ${state} labor law compliance expert. Analyze these ${employeesData.length} employee records for violations.

CURRENT LAWS (as of 2026):
${stateLaws}

PENALTY & FINE INFORMATION:
${penaltyInfo}

EMPLOYEES TO ANALYZE:
${employeesSection}

TASK:
For EACH employee above:
1. Validate pre-detected violations - DISCARD any where current_value == required_value (not a violation)
2. Find additional violations not caught by rule-based checks
3. Identify any loophole exploitation patterns
4. For each violation, provide exact law citations from ${state} law
5. Estimate penalties based on the penalty information provided
6. LANGUAGE: Never say "worked X hours in a week" unless you have actual weekly data breakdown. Instead use: "reported hours suggest potential overtime depending on weekly distribution"

Return ONLY valid JSON in this exact format:
{
  "employees": [
    {
      "employee_id": "The EMPLOYEE ID from input (fingerprint)",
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
  ],
  "compliance_note": "Wage rates based on latest publicly available ordinances as of 2026. Rates may vary by jurisdiction and effective date. Users should verify all wage requirements locally with official sources before taking compliance action."
}

If an employee has no violations, return: {"employee_id": "...", "violations": [], "compliance_note": "See main compliance_note"}
IMPORTANT: Return ONLY the JSON object, no additional text. CRITICAL: Each object must include the employee_id field. CRITICAL: Filter out violations where current_value == required_value.`;
}

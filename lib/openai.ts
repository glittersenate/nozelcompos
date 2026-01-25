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
  }>,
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
              2,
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
1. Validate pre-detected violations
2. Find additional violations not caught by rule-based checks
3. Identify any loophole exploitation patterns
4. For each violation, provide exact law citations from ${state} law
5. Estimate penalties based on the penalty information provided
6. For suggested_fix, provide DETAILED step-by-step instructions including:
   - Numbered steps (1, 2, 3...)
   - Exact dollar amounts to pay (with calculation breakdown)
   - Specific payment deadline (within 30 days of discovery)
   - System/process changes needed to prevent recurrence
   - Compliance documentation requirements per ${state} law

Return ONLY valid JSON in this exact format:
{
  "employees": [
    {
      "employee_id": "The EMPLOYEE ID from input (fingerprint)",
      "violations": [
        {
          "type": "minimum_wage" | "overtime" | "misclassification" | "meal_rest_break" | "wage_theft" | "tip_credit_abuse" | "exempt_misclassification" | "piece_rate_minimum_wage" | "commission_below_minimum",
          "severity": "critical" | "high" | "medium" | "low",
          "description": "Clear explanation of the violation with specific amounts",
          "law_citation": "Specific law reference (e.g., CA Labor Code §510)",
          "penalty_estimate": "Estimated penalty range with breakdown (e.g., $X in back wages + $Y-$Z statutory penalties)",
          "current_value": "Current situation (e.g., Paid $14/hr for 40 hours = $560/week)",
          "required_value": "Legal requirement with amounts (e.g., CA minimum $16.90/hr = $676/week)",
          "suggested_fix": "Numbered step-by-step actions: 1. Calculate back wages... 2. Update payroll by [DATE]... 3. Document correction... etc."
        }
      ]
    }
  ]
}

If an employee has no violations, return: {"employee_id": "...", "violations": []}
IMPORTANT: Return ONLY the JSON object, no additional text. CRITICAL: Each object must include the employee_id field.`;
}

/**
 * Build prompt for AI data correction of employee records with quality issues.
 * Handles negative pay, missing names/locations, and ambiguous pay types.
 */
export function buildDataCorrectionPrompt(
  employeeRecords: Array<Record<string, any>>,
  dataIssues: {
    negativePayRows: number[];
    missingNameRows: number[];
    invalidHoursRows: number[];
    partialRows: number[];
    anomalies: string[];
  },
): string {
  return `You are a payroll data correction assistant. Fix the following employee records based on detected data quality issues.

ISSUES DETECTED:
- Rows with negative gross_pay (correct to 0): ${
    dataIssues.negativePayRows.join(", ") || "none"
  }
- Rows missing employee names: ${
    dataIssues.missingNameRows.join(", ") || "none"
  }
- Rows with invalid hours_worked: ${
    dataIssues.invalidHoursRows.join(", ") || "none"
  }
- Anomalies: ${dataIssues.anomalies.join("; ") || "none"}

CORRECTION RULES:
1. Negative gross_pay → Set to 0
2. Missing/empty name → Infer from other fields if available, otherwise use "Unknown Employee" (with index as identifier)
3. Missing/empty location → Infer from context or use "Unknown"
4. Ambiguous pay_type → Infer from hourly_rate/salary presence (has hourly_rate = "hourly", has salary = "salary", both = "salary", neither = infer from gross_pay/hours ratio or "hourly")
5. Invalid hours_worked → Set to 0
6. Preserve all other fields unchanged

EMPLOYEE DATA:
${JSON.stringify(employeeRecords, null, 2)}

Return ONLY valid JSON in this exact format (no markdown, no extra text):
{
  "corrected_employees": [
    {
      "original_index": 0,
      "corrections": {
        "field_name": "new_value"
      },
      "corrected_record": { complete EmployeeRecord with all fixes applied }
    }
  ]
}`;
}

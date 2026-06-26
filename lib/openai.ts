import OpenAI from "openai";

if (!process.env.OPENAI_API_KEY) {
  throw new Error("OPENAI_API_KEY environment variable is not set");
}

export const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export const GPT_MODEL = "gpt-4o";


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
    missingHourlyRateRows: number[];
    partialRows: number[];
    anomalies: string[];
  },
): string {
  return `You are a payroll data correction assistant. Fix ONLY the specific data quality issues detected below.

ISSUES THAT NEED CORRECTION:
- Rows with negative gross_pay: ${
    dataIssues.negativePayRows.join(", ") || "none"
  } → Fix by setting gross_pay to 0
- Rows with EMPTY/MISSING names: ${
    dataIssues.missingNameRows.join(", ") || "none"
  } → Fix by setting name to "Unknown Employee (index)"
- Rows with invalid hours_worked: ${
    dataIssues.invalidHoursRows.join(", ") || "none"
  } → Fix by setting hours_worked to 0
- Rows with missing/invalid hourly_rate: ${
    dataIssues.missingHourlyRateRows.join(", ") || "none"
  } → Fix by inferring from gross_pay/hours_worked or setting to reasonable default

IMPORTANT RULES:
1. ONLY correct the rows and fields listed above
2. Do NOT modify valid data (e.g., "John Doe" stays "John Doe")
3. Do NOT modify fields that are not in the issues list
4. If a row has no issues, return empty corrections object for it

EMPLOYEE DATA:
${JSON.stringify(employeeRecords, null, 2)}

Return ONLY valid JSON (no markdown, no extra text):
{
  "corrected_employees": [
    {
      "original_index": 0,
      "corrections": { "field": "value" },
      "corrected_record": { ...full record with corrections applied... }
    }
  ]
}`;
}

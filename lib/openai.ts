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
    partialRows: number[];
    anomalies: string[];
  },
): string {
  return `You are a payroll data correction assistant. Fix ONLY the specific data quality issues detected below.

FORBIDDEN:
NEVER infer, calculate, or invent values for: \`hourly_rate\`, \`gross_pay\`, \`hours_worked\`, \`overtime_hours\`, \`meal_breaks\`, \`pay_dates\`. If these fields are missing, leave them absent in the corrected record.

PERMITTED CORRECTION TYPES:
1. Whitespace/formatting cleanup.
2. State normalization (\`California\` → \`CA\`, \`california\` → \`CA\`).
3. Classification normalization (\`1099 contractor\` → \`1099\`, \`W2\` → \`W-2\`).
4. Missing name substitution (for rows with missing names, replace with "Unknown Employee").

ISSUES THAT NEED CORRECTION:
- Rows with EMPTY/MISSING names: ${
    dataIssues.missingNameRows.join(", ") || "none"
  } → Fix by setting name to "Unknown Employee"

IMPORTANT RULES:
1. ONLY correct the rows and fields listed above using the permitted correction types.
2. Do NOT modify valid data.
3. Do NOT modify fields that are not in the issues list.
4. If a row has no issues, return empty corrections object for it.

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

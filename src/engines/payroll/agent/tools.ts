/**
 * Agentic payroll tools — schema contract for the future agent loop.
 * No OpenAI dependency here: the chat layer maps these definitions into its
 * function-calling format, keeping this engine framework-agnostic.
 */

export interface PayrollToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export const PAYROLL_TOOLS: PayrollToolDefinition[] = [
  {
    name: "compute_payroll",
    description: "Compute a payroll run with India-specific statutory deductions from the uploaded employee records.",
    parameters: {
      type: "object",
      properties: {
        period: { type: "string", description: "Payroll period label, e.g. 2026-11" },
        skipComponents: {
          type: "array",
          items: { type: "string", enum: ["pf", "esi", "tds", "gratuity", "bonus"] },
        },
      },
      required: ["period"],
    },
  },
  {
    name: "explain_deduction",
    description: "Explain a statutory deduction (PF, ESI, TDS, gratuity, bonus) with its governing Indian law.",
    parameters: {
      type: "object",
      properties: {
        component: { type: "string", enum: ["pf", "esi", "tds", "gratuity", "bonus", "minimum_wage"] },
      },
      required: ["component"],
    },
  },
];

export type PayrollToolName = (typeof PAYROLL_TOOLS)[number]["name"];

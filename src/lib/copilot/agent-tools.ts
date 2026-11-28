/**
 * Agent Tools for the India Compliance Copilot
 *
 * OpenAI function-calling schemas and their executors. Every executor wraps
 * an existing app/engine function — no US-specific rules and no dedicated
 * citation-link helper. Citations use plain search URLs.
 *
 * Read tools: find_violations, get_employee_detail, look_up_law,
 *             compare_to_previous_check, compute_payroll
 * Write/preview tools: prepare_corrections, export_corrections
 */

import type OpenAI from "openai";
import type { Violation } from "@/types/database";
import { queryViolations } from "@/lib/copilot/violation-query";
import { createCorrectionWorkflow } from "@/lib/copilot/correction-workflow";
import type { CorrectionPreview } from "@/lib/copilot/correction-workflow";
import type { ParsedIntent } from "@/lib/copilot/intent-parser";
import { retrieveLaw } from "@/lib/rag";
import {
  getViolationsByCheck,
  getRecentChecks,
  getComplianceCheck,
} from "@/lib/db/queries";
import { runPayroll, type PayrollRunInput } from "@/engines/payroll";
import {
  PAYROLL_SYSTEMS,
  isValidPayrollSystem,
  type PayrollSystem,
} from "@/engines/payroll/exports/generic";

// ─── Context passed to every executor ───────────────────────────────────────

export interface AgentToolContext {
  userId: string;
  analysisId: string;
  /** Pre-computed in the chat route from the check's raw_data. */
  checkContext: {
    cityFilter?: string;
    /** Indian state / union territory name. */
    state: string;
    checkDate: Date;
  };
}

/** Citation shape the chat UI already renders. */
export interface ToolCitation {
  title: string;
  url: string;
  snippet: string;
}

/** India violation categories (mirror of intent-parser). */
const VIOLATION_TYPE_ENUM = [
  "pf_shortfall",
  "esi_shortfall",
  "tds_shortfall",
  "gratuity_shortfall",
  "bonus_shortfall",
  "minimum_wage",
  "working_hours",
  "recordkeeping",
] as const;

const SEVERITY_ENUM = ["critical", "high", "medium", "low"] as const;

type SkipComponent = "pf" | "esi" | "tds" | "gratuity" | "bonus";
const SKIP_COMPONENT_ENUM: SkipComponent[] = [
  "pf",
  "esi",
  "tds",
  "gratuity",
  "bonus",
];

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Plain search URL — no jurisdiction-specific citation-link mapping. */
function buildSearchUrl(query: string): string {
  const trimmed = query.trim();
  if (!trimmed) return "";
  return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
}

/** Build a clickable citation from a retrieved law chunk. */
function chunkToCitation(chunk: {
  source: string;
  title?: string;
  content: string;
}): ToolCitation {
  const label = chunk.title ? `${chunk.source} — ${chunk.title}` : chunk.source;
  const snippet =
    chunk.content.length > 180
      ? `${chunk.content.slice(0, 180).trim()}…`
      : chunk.content;
  return {
    title: label,
    url: buildSearchUrl(chunk.source),
    snippet,
  };
}

/** Generic India law references used when the vector store has no chunks. */
const INDIA_LAW_REFERENCES: ToolCitation[] = [
  {
    title: "Employees' Provident Funds and Miscellaneous Provisions Act, 1952",
    url: buildSearchUrl("Employees Provident Funds Act 1952 India"),
    snippet:
      "Employers must contribute 12% of wages towards the employee provident fund; shortfalls are recoverable with interest and damages.",
  },
  {
    title: "Employees' State Insurance Act, 1948",
    url: buildSearchUrl("Employees State Insurance Act 1948 India"),
    snippet:
      "Establishments covered under the ESI Act must remit employee and employer contributions on time for eligible employees.",
  },
  {
    title: "Income Tax Act, 1961 — Tax Deducted at Source",
    url: buildSearchUrl("Income Tax Act 1961 TDS India salary"),
    snippet:
      "TDS on salary must be deducted at the prescribed rates and deposited with the Income Tax Department within the due date.",
  },
  {
    title: "Payment of Gratuity Act, 1972",
    url: buildSearchUrl("Payment of Gratuity Act 1972 India"),
    snippet:
      "Gratuity is payable on termination after five years of continuous service at the statutory rate.",
  },
  {
    title: "Payment of Bonus Act, 1965",
    url: buildSearchUrl("Payment of Bonus Act 1965 India"),
    snippet:
      "Eligible employees must receive the statutory minimum bonus, calculated on the salary or wage ceiling under the Act.",
  },
  {
    title: "Code on Wages, 2019",
    url: buildSearchUrl("Code on Wages 2019 India minimum wage"),
    snippet:
      "The Code consolidates minimum wage, wage payment, bonus and equal remuneration provisions across India.",
  },
];

function fallbackLawReferences(query: string): ToolCitation[] {
  const lower = query.toLowerCase();
  return INDIA_LAW_REFERENCES.filter((reference) =>
    reference.title.toLowerCase().split(" ").some(
      (word) => word.length > 3 && lower.includes(word),
    ),
  ).slice(0, 4);
}

function numeric(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "string") {
    const parsed = parseFloat(value.replace(/[₹,\s]/g, ""));
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

type EmployeePayrollRecord = PayrollRunInput["employees"][number];

/** Map an uploaded (possibly provider-shaped) record to a payroll input row. */
function toPayrollRecord(raw: Record<string, any>): EmployeePayrollRecord {
  const name = raw.employee_name ?? raw.name ?? raw.employeeName ?? "Unknown";
  return {
    employee_name: String(name),
    employee_id: raw.employee_id ?? raw.employeeId,
    state: raw.state ?? raw.location,
    city: raw.city,
    gross_pay: numeric(raw.gross_pay ?? raw.gross ?? raw.salary),
    basic_wage: numeric(raw.basic_wage ?? raw.basic),
    dearness_allowance: numeric(raw.dearness_allowance ?? raw.da),
    house_rent_allowance: numeric(raw.house_rent_allowance ?? raw.hra),
    other_allowances: numeric(raw.other_allowances),
    hours_worked: numeric(raw.hours_worked),
    days_worked: numeric(raw.days_worked),
    pf_deducted: numeric(raw.pf_deducted ?? raw.pf),
    esi_deducted: numeric(raw.esi_deducted ?? raw.esi),
    tds_deducted: numeric(raw.tds_deducted ?? raw.tds),
    gratuity_paid: numeric(raw.gratuity_paid ?? raw.gratuity),
    bonus_paid: numeric(raw.bonus_paid ?? raw.bonus),
    designation: raw.designation ?? raw.job_title,
    date_of_joining: raw.date_of_joining,
    raw: raw as Record<string, string>,
  };
}

// ─── Tool result side channels ───────────────────────────────────────────────

export interface CopilotPreviewResponse {
  type: "preview";
  preview: CorrectionPreview;
  actionId: string;
  intent: ParsedIntent;
}

/**
 * Direct download (skip the preview card). `content` is base64-encoded to
 * match the contract of /api/copilot/generate.
 */
export interface CopilotDownloadResponse {
  type: "download";
  system: string;
  employeeCount: number;
  correctionCount: number;
  csv: { content: string; filename: string; mimeType: "text/csv" };
}

export type CopilotResponse =
  | CopilotPreviewResponse
  | CopilotDownloadResponse;

// ─── Executors ───────────────────────────────────────────────────────────────

async function findViolations(
  args: { violationType?: string; severity?: string },
  ctx: AgentToolContext,
) {
  const result = await queryViolations({
    analysisId: ctx.analysisId,
    violationType: args.violationType,
    severity: args.severity as Violation["severity"] | undefined,
  });

  // Lightweight summary only — NOT the full violations array.
  return {
    violationCount: result.totalCount,
    employeesAffected: result.employeeCount,
    totalAdjustment: Math.round(result.totalAdjustment * 100) / 100,
    breakdownByType: result.breakdown,
    states: result.states,
  };
}

async function getEmployeeDetail(
  args: { employeeName: string },
  ctx: AgentToolContext,
) {
  const all = await getViolationsByCheck(ctx.analysisId);
  const needle = (args.employeeName || "").trim().toLowerCase();

  if (!needle) return { error: "employeeName is required" };

  const matches = all.filter((v) =>
    v.employee_name?.toLowerCase().includes(needle),
  );

  if (matches.length === 0) {
    const known = Array.from(
      new Set(all.map((v) => v.employee_name).filter(Boolean)),
    ).slice(0, 20);
    return {
      found: false,
      message: `No violations found for an employee matching "${args.employeeName}".`,
      knownEmployees: known,
    };
  }

  return {
    found: true,
    employeeName: matches[0].employee_name,
    violationCount: matches.length,
    violations: matches.map((v) => ({
      type: v.violation_type,
      severity: v.severity,
      description: v.description,
      lawCitation: v.law_citation,
      penaltyEstimate: v.penalty_estimate,
      currentValue: v.current_value,
      requiredValue: v.required_value,
      suggestedFix: v.suggested_fix,
    })),
  };
}

async function lookUpLaw(args: { query: string }, ctx: AgentToolContext) {
  const chunks = await retrieveLaw(args.query, {
    topK: 4,
    effectiveDate: ctx.checkContext.checkDate,
    city: ctx.checkContext.cityFilter,
    state: ctx.checkContext.state,
  });

  if (!chunks || chunks.length === 0) {
    const fallback = fallbackLawReferences(args.query || "");
    if (fallback.length === 0) {
      return { found: false, message: "No matching law found.", chunks: [] };
    }
    return {
      found: true,
      chunks: fallback.map((c) => ({ source: c.title, content: c.snippet })),
      __citations: fallback,
    };
  }

  const citations = chunks.map((c) =>
    chunkToCitation({ source: c.source, title: c.title, content: c.content }),
  );

  return {
    found: true,
    chunks: chunks.map((c) => ({
      source: c.source,
      title: c.title,
      effectiveDate: c.effective_date,
      content: c.content,
    })),
    __citations: citations,
  };
}

async function compareToPreviousCheck(
  _args: Record<string, never>,
  ctx: AgentToolContext,
) {
  const recent = await getRecentChecks(ctx.userId, 25);
  const currentIdx = recent.findIndex((c) => c.id === ctx.analysisId);

  if (currentIdx === -1) {
    return { found: false, message: "Current check not found in history." };
  }

  const current = recent[currentIdx];
  const previous = recent[currentIdx + 1];
  if (!previous) {
    return {
      found: false,
      message: "This is the earliest check — nothing to compare against.",
    };
  }

  const [currentViolations, previousViolations] = await Promise.all([
    getViolationsByCheck(current.id),
    getViolationsByCheck(previous.id),
  ]);

  const countByType = (violations: Violation[]) => {
    const counts: Record<string, number> = {};
    for (const v of violations) {
      counts[v.violation_type] = (counts[v.violation_type] || 0) + 1;
    }
    return counts;
  };

  const currentByType = countByType(currentViolations);
  const previousByType = countByType(previousViolations);
  const allTypes = new Set([
    ...Object.keys(currentByType),
    ...Object.keys(previousByType),
  ]);
  const byTypeDelta: Record<string, number> = {};
  for (const t of allTypes) {
    byTypeDelta[t] = (currentByType[t] || 0) - (previousByType[t] || 0);
  }

  return {
    found: true,
    current: {
      fileName: current.file_name,
      date: current.created_at,
      complianceScore: current.compliance_score,
      totalViolations: currentViolations.length,
    },
    previous: {
      fileName: previous.file_name,
      date: previous.created_at,
      complianceScore: previous.compliance_score,
      totalViolations: previousViolations.length,
    },
    scoreDelta:
      (current.compliance_score ?? 0) - (previous.compliance_score ?? 0),
    violationDelta: currentViolations.length - previousViolations.length,
    byTypeDelta,
  };
}

/** Run the payroll engine against the current check's uploaded raw_data. */
async function computePayroll(
  args: { period?: string; skipComponents?: string[] },
  ctx: AgentToolContext,
) {
  const check = await getComplianceCheck(ctx.analysisId, ctx.userId);
  if (!check) {
    return { found: false, message: "Compliance check not found." };
  }

  const raw: unknown = check.raw_data;
  let records: Array<Record<string, any>> = [];
  if (Array.isArray(raw)) {
    records = raw as Array<Record<string, any>>;
  } else if (raw && typeof raw === "object") {
    const container = raw as Record<string, unknown>;
    if (Array.isArray(container.employees)) {
      records = container.employees as Array<Record<string, any>>;
    } else if (Array.isArray(container.parsed_data)) {
      records = container.parsed_data as Array<Record<string, any>>;
    } else if (Array.isArray(container.raw_data)) {
      records = container.raw_data as Array<Record<string, any>>;
    }
  }

  if (records.length === 0) {
    return {
      found: false,
      message: "No employee records found in the uploaded payroll data.",
    };
  }

  const skipComponents = (args.skipComponents ?? []).filter((component):
    component is SkipComponent =>
    SKIP_COMPONENT_ENUM.includes(component as SkipComponent),
  );
  const period =
    args.period?.trim() ||
    ctx.checkContext.checkDate.toISOString().slice(0, 7) ||
    new Date().toISOString().slice(0, 7);

  const run = runPayroll({
    period,
    employees: records.map(toPayrollRecord),
    skipComponents,
  });

  return {
    found: true,
    period: run.period,
    employeeCount: run.lines.length,
    totalGross: run.totalGross,
    totalNet: run.totalNet,
    generatedAt: run.generatedAt,
    lines: run.lines.map((line) => ({
      employeeName: line.employee_name,
      gross: line.gross,
      pfEmployee: line.pfEmployee,
      pfEmployer: line.pfEmployer,
      esiEmployee: line.esiEmployee,
      esiEmployer: line.esiEmployer,
      tds: line.tds,
      gratuityAccrual: line.gratuityAccrual,
      bonus: line.bonus,
      netPay: line.netPay,
    })),
    note: "India statutory components (PF, ESI, TDS, gratuity, bonus) computed from uploaded records. Amounts in ₹; estimates only.",
  };
}

async function prepareCorrections(
  args: { violationType?: string; state?: string },
  ctx: AgentToolContext,
) {
  const state = args.state?.trim() || ctx.checkContext.state?.trim() || "India";
  const result = await queryViolations({
    analysisId: ctx.analysisId,
    state,
    violationType: args.violationType,
  });

  if (result.violations.length === 0) {
    return {
      found: false,
      message: `No ${args.violationType ?? ""} violations found to correct.`.trim(),
    };
  }

  const intent: ParsedIntent = {
    type: "fix",
    state,
    violationType: args.violationType ?? null,
    action: "fix",
    confidence: 0.95,
    rawCommand: `Fix ${args.violationType ?? "all"} violations for ${state}`,
  };

  const workflow = await createCorrectionWorkflow(
    {
      analysisId: ctx.analysisId,
      violations: result.violations,
      state,
      violationType: args.violationType,
    },
    ctx.userId,
    { parsedIntent: intent, commandText: intent.rawCommand },
  );

  if (!workflow.actionId) {
    return { error: "Failed to create correction workflow" };
  }

  const copilotResponse: CopilotPreviewResponse = {
    type: "preview",
    preview: workflow.preview,
    actionId: workflow.actionId,
    intent,
  };

  return {
    prepared: true,
    employeesAffected: workflow.preview.employeeCount,
    violationCount: workflow.preview.violationCount,
    totalAdjustment: workflow.preview.totalAdjustment,
    breakdown: workflow.preview.breakdown,
    __copilotResponse: copilotResponse,
  };
}

/**
 * Generate a correction CSV directly (skip the preview card + Generate
 * button). No copilot_actions row is created — ad-hoc single-shot downloads.
 */
async function exportCorrections(
  args: {
    system: string;
    violationType?: string;
    employeeName?: string;
    state?: string;
  },
  ctx: AgentToolContext,
) {
  const system = args.system;
  if (!isValidPayrollSystem(system)) {
    return {
      error: `Unsupported payroll system: "${system}". Supported: ${PAYROLL_SYSTEMS.join(", ")}.`,
    };
  }

  const state = args.state?.trim() || ctx.checkContext.state?.trim() || "India";
  const result = await queryViolations({
    analysisId: ctx.analysisId,
    violationType: args.violationType,
    state,
  });

  let violations = result.violations;
  if (args.employeeName) {
    const needle = args.employeeName.trim().toLowerCase();
    violations = violations.filter((v) =>
      (v.employee_name || "").toLowerCase().includes(needle),
    );
  }

  if (violations.length === 0) {
    const filterDesc = [
      args.violationType ? `${args.violationType} violations` : "violations",
      args.employeeName ? `for "${args.employeeName}"` : "",
    ]
      .filter(Boolean)
      .join(" ");
    return { found: false, message: `No ${filterDesc} found to export.` };
  }

  const workflow = await createCorrectionWorkflow(
    {
      analysisId: ctx.analysisId,
      violations,
      state,
      violationType: args.violationType ?? undefined,
    },
    ctx.userId,
    { persistAction: false },
  );

  const date = new Date().toISOString().split("T")[0];
  const typeSegment = args.violationType ?? "all";
  const employeeSegment = args.employeeName
    ? `-${args.employeeName.toLowerCase().replace(/\s+/g, "-")}`
    : "";
  const filename = `nozel-corrections-${system}-${typeSegment}${employeeSegment}-${date}.csv`;

  const csvText = await workflow.generateCSV(system as PayrollSystem);
  const csv = Buffer.from(csvText, "utf8").toString("base64");

  const copilotResponse: CopilotDownloadResponse = {
    type: "download",
    system,
    employeeCount: workflow.preview.employeeCount,
    correctionCount: workflow.preview.violationCount,
    csv: { content: csv, filename, mimeType: "text/csv" },
  };

  return {
    exported: true,
    system,
    employeesAffected: workflow.preview.employeeCount,
    correctionCount: workflow.preview.violationCount,
    __copilotResponse: copilotResponse,
  };
}

// ─── Registry ────────────────────────────────────────────────────────────────

type ToolExecutor = (
  args: any,
  ctx: AgentToolContext,
) => Promise<Record<string, unknown>>;

export const TOOL_EXECUTORS: Record<string, ToolExecutor> = {
  find_violations: findViolations,
  get_employee_detail: getEmployeeDetail,
  look_up_law: lookUpLaw,
  compare_to_previous_check: compareToPreviousCheck,
  compute_payroll: computePayroll,
  prepare_corrections: prepareCorrections,
  export_corrections: exportCorrections,
};

/** Always resolves — errors become `{ error }` so the model can recover. */
export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  ctx: AgentToolContext,
): Promise<Record<string, unknown>> {
  const executor = TOOL_EXECUTORS[name];
  if (!executor) return { error: `Unknown tool: ${name}` };
  try {
    return await executor(args, ctx);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Tool "${name}" failed:`, message);
    return { error: message };
  }
}

// ─── OpenAI tool schemas ──────────────────────────────────────────────────────

export const AGENT_TOOLS: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "find_violations",
      description:
        "Get a summary of India payroll compliance violations in the current check — counts, employees affected, total adjustment, and breakdown by type. Use this first to understand what's wrong before answering or preparing fixes. Optionally filter by violation type or severity.",
      parameters: {
        type: "object",
        properties: {
          violationType: {
            type: "string",
            enum: [...VIOLATION_TYPE_ENUM],
            description: "Optional: restrict to one violation category.",
          },
          severity: {
            type: "string",
            enum: [...SEVERITY_ENUM],
            description: "Optional: restrict to one severity level.",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_employee_detail",
      description:
        "Get every violation for ONE specific employee by name (partial match allowed). Use when the user asks about a particular person's pay.",
      parameters: {
        type: "object",
        properties: {
          employeeName: {
            type: "string",
            description: "Full or partial employee name to look up.",
          },
        },
        required: ["employeeName"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "look_up_law",
      description:
        "Search Indian labour law (EPF Act, ESI Act, Income Tax Act, Gratuity Act, Bonus Act, Code on Wages, state rules) for text relevant to a question. Use when the user asks WHY something is non-compliant. Citations are shown to the user automatically.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description:
              "What to look up, e.g. 'EPF contribution shortfall' or 'gratuity eligibility after five years'.",
          },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "compare_to_previous_check",
      description:
        "Compare the current check against the user's previous check — compliance-score change, violation-count change, and per-type deltas.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "compute_payroll",
      description:
        "Compute a payroll run with India statutory deductions from the uploaded employee records (read from the current check's raw_data). Use for questions about gross/net pay, PF, ESI, TDS, gratuity or bonus amounts. Optionally skip components or provide a period label.",
      parameters: {
        type: "object",
        properties: {
          period: {
            type: "string",
            description: "Payroll period label, e.g. 2026-11. Defaults to the check month.",
          },
          skipComponents: {
            type: "array",
            items: { type: "string", enum: [...SKIP_COMPONENT_ENUM] },
            description: "Optional statutory components to exclude from the run.",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_corrections",
      description:
        "Prepare a payroll correction preview for a violation type. Call when the user wants to FIX, correct, resolve, or generate corrections for India payroll violations. After calling it, stop and let the user review the preview — do not call other tools.",
      parameters: {
        type: "object",
        properties: {
          violationType: {
            type: "string",
            enum: [...VIOLATION_TYPE_ENUM],
            description:
              "The violation type to correct. Omit only if the user clearly wants all violations corrected at once.",
          },
          state: {
            type: "string",
            description:
              "Indian state or union territory name. Defaults to the check's state, or India.",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "export_corrections",
      description:
        "Generate a correction CSV and deliver it as a download. Use when the user asks to EXPORT, DOWNLOAD, or GENERATE a file — this skips the preview card. Only the generic CSV format is supported. Optional filters: violationType and employeeName (partial match).",
      parameters: {
        type: "object",
        properties: {
          system: {
            type: "string",
            enum: [...PAYROLL_SYSTEMS],
            description: "Target payroll system. Only 'generic' is supported.",
          },
          violationType: {
            type: "string",
            enum: [...VIOLATION_TYPE_ENUM],
            description: "Optional — export only one violation category.",
          },
          employeeName: {
            type: "string",
            description:
              "Optional — partial employee name match, exports only that person's corrections.",
          },
          state: {
            type: "string",
            description:
              "Indian state or union territory name. Defaults to the check's state, or India.",
          },
        },
        required: ["system"],
      },
    },
  },
];

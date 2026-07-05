/**
 * Agent Tools for the Compliance Copilot
 *
 * Defines the OpenAI function-calling tool schemas and their executors.
 * Every executor is a thin wrapper over an EXISTING Nozel function —
 * nothing here reinvents query, correction, PAGA, or RAG logic. The
 * agent loop (lib/copilot/agent.ts) selects and chains these tools to
 * satisfy natural-language requests.
 *
 * Read tools (find_violations, get_employee_detail, look_up_law,
 * estimate_paga_exposure, compare_to_previous_check) fetch data on
 * demand — this replaces the old "dump every violation into the system
 * prompt" approach and scales to large checks.
 *
 * The single write tool (prepare_corrections) only builds a preview +
 * copilot_actions record; the actual file generation stays behind the
 * user's click on the preview card (unchanged /api/copilot/generate).
 */

import type OpenAI from "openai";
import type { Violation } from "@/types/database";
import type { ViolationResult } from "@/lib/compliance-analyzer";
import { queryViolations } from "@/lib/copilot/violation-query";
import { createCorrectionWorkflow } from "@/lib/copilot/correction-workflow";
import type { CorrectionPreview } from "@/lib/copilot/correction-workflow";
import type { ParsedIntent } from "@/lib/copilot/intent-parser";
import { calculatePAGAExposure } from "@/lib/compliance/shared/penalties";
import { retrieveLaw } from "@/lib/rag";
import { getViolationsByCheck, getRecentChecks } from "@/lib/db/queries";
import { getCitationUrl, getCitationSearchUrl } from "@/lib/citation-links";

// ─── Context passed to every executor ───────────────────────────────────────

export interface AgentToolContext {
  userId: string;
  analysisId: string;
  /** Pre-computed in the chat route from the check's raw_data. */
  checkContext: {
    cityFilter?: string;
    state: string;
    checkDate: Date;
  };
}

/** Citation shape the chat UI already renders (compliance-chat.tsx). */
export interface ToolCitation {
  title: string;
  url: string;
  snippet: string;
}

/** Canonical CA-supported violation categories (mirror of intent-parser). */
const VIOLATION_TYPE_ENUM = [
  "overtime",
  "minimum_wage",
  "meal_rest_break",
  "waiting_time",
  "paystub",
  "classification",
  "misclassification",
  "deductions",
  "sick_leave",
  "piece_rate",
  "split_shift",
];

const SEVERITY_ENUM = ["critical", "high", "medium", "low"];

/** Payroll systems we ship adapters for. Mirrors lib/payroll-adapters/types.ts
 * but is duplicated here so the tool schema lives next to its executor. */
const PAYROLL_SYSTEM_ENUM = [
  "adp",
  "gusto",
  "paychex",
  "workday",
  "quickbooks",
  "generic",
] as const;

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Cast a DB Violation to the ViolationResult shape the math layers expect. */
function toViolationResult(v: Violation): ViolationResult {
  return {
    employee_name: v.employee_name,
    violation_type: v.violation_type,
    severity: v.severity,
    description: v.description,
    law_citation: v.law_citation,
    penalty_estimate: v.penalty_estimate,
    current_value: v.current_value,
    required_value: v.required_value,
    suggested_fix: v.suggested_fix,
    combo_violations: v.combo_violations || [],
    industry_context: v.industry_context,
    detected_loopholes: [],
  };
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
    url: getCitationUrl(chunk.source) ?? getCitationSearchUrl(chunk.source),
    snippet,
  };
}

// ─── Tool result type ────────────────────────────────────────────────────────

// ─── Tool result type ────────────────────────────────────────────────────────

/**
 * Some tools carry side-channel data the agent loop consumes but the model
 * should not see verbatim (citations, the copilot preview, a generated CSV
 * download). Executors return the model-facing payload directly; the special
 * tools attach `__citations` / `__copilotResponse` which the loop strips
 * before sending the result back to the model.
 */
export interface CopilotPreviewResponse {
  type: "preview";
  preview: CorrectionPreview;
  actionId: string;
  intent: ParsedIntent;
}

/**
 * Direct download (skip the preview card). The chat UI renders this via the
 * existing CopilotDownloadCard — `content` is base64-encoded to match the
 * contract of /api/copilot/generate, so the browser File API gets the raw
 * CSV bytes on decode.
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
    estimatedBackPay: Math.round(result.totalAdjustment * 100) / 100,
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

  if (!needle) {
    return { error: "employeeName is required" };
  }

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
    return { found: false, message: "No matching law found.", chunks: [] };
  }

  const citations = chunks.map((c) =>
    chunkToCitation({ source: c.source, title: c.title, content: c.content }),
  );

  return {
    found: true,
    // Model-facing: the statute text it should reason over.
    chunks: chunks.map((c) => ({
      source: c.source,
      title: c.title,
      effectiveDate: c.effective_date,
      content: c.content,
    })),
    // Side-channel: lit into the UI's citation chips by the agent loop.
    __citations: citations,
  };
}

async function estimatePagaExposure(
  args: { violationType?: string },
  ctx: AgentToolContext,
) {
  const result = await queryViolations({
    analysisId: ctx.analysisId,
    violationType: args.violationType,
  });

  if (result.violations.length === 0) {
    return {
      found: false,
      message: "No matching violations to estimate PAGA exposure for.",
    };
  }

  const violationResults = result.violations.map(toViolationResult);
  const estimatedClassSize = result.employeeCount;
  // Mirror the analyzer's single-cycle assumption (compliance-analyzer.ts).
  const payPeriodsAffected = 1;

  const exposure = calculatePAGAExposure(
    violationResults,
    payPeriodsAffected,
    estimatedClassSize,
  );

  return {
    found: true,
    totalExposure: exposure.totalExposure,
    lwdaShare: exposure.lwdaShare, // 75% to the state
    employeeShare: exposure.employeeShare, // 25% to employees
    byViolationType: exposure.byViolationType,
    estimatedClassSize: exposure.estimated_class_size,
    statuteOfLimitationsYears: exposure.statute_of_limitations_years,
    note: "Per-pay-period civil penalties ($100 first / $200 subsequent), single pay cycle assumed. Estimate only — not legal advice.",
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
  const previous = recent[currentIdx + 1]; // next-oldest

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

async function prepareCorrections(
  args: { violationType?: string; state?: string },
  ctx: AgentToolContext,
) {
  const state = args.state || ctx.checkContext.state || "CA";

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
    {
      parsedIntent: intent,
      commandText: intent.rawCommand,
    },
  );

  if (!workflow.actionId) {
    // Should never happen — prepare_corrections always persists.
    return { error: "Failed to create correction workflow" };
  }

  const copilotResponse: CopilotPreviewResponse = {
    type: "preview",
    preview: workflow.preview,
    actionId: workflow.actionId,
    intent,
  };

  return {
    // Model-facing: enough to write a contextual one-liner.
    prepared: true,
    employeesAffected: workflow.preview.employeeCount,
    violationCount: workflow.preview.violationCount,
    totalAdjustment: workflow.preview.totalAdjustment,
    breakdown: workflow.preview.breakdown,
    // Side-channel: the loop turns this into the rendered preview card.
    __copilotResponse: copilotResponse,
  };
}

/**
 * Generate a correction CSV directly (skip the preview card + Generate
 * button). Backs natural-language requests like "Export the overtime
 * corrections as ADP" or "Download John Smith's QuickBooks file".
 *
 * Filtering mirrors prepare_corrections plus an optional employee-name
 * substring match. No `copilot_actions` DB row is created — these are
 * ad-hoc, single-shot downloads, not actions that need replay.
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
  if (!PAYROLL_SYSTEM_ENUM.includes(system as (typeof PAYROLL_SYSTEM_ENUM)[number])) {
    return {
      error: `Unsupported payroll system: "${system}". Supported: ${PAYROLL_SYSTEM_ENUM.join(
        ", ",
      )}.`,
    };
  }

  const state = args.state || ctx.checkContext.state || "CA";

  // Reuse the same violation query the preview tool uses.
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
    return {
      found: false,
      message: `No ${filterDesc} found to export.`,
    };
  }

  // Direct CSV, no preview step, no DB row.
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

  // Paychex gets its own .pay extension as a common Paychex Flex convention
  // for batch files; everything else is .csv to match how the existing
  // /api/corrections/generate endpoint names downloads.
  const isPaychex = system === "paychex";
  const ext = isPaychex ? "pay" : "csv";
  const date = new Date().toISOString().split("T")[0];
  const typeSegment = args.violationType ?? "all";
  const employeeSegment = args.employeeName
    ? `-${args.employeeName.toLowerCase().replace(/\s+/g, "-")}`
    : "";
  const filename = `nozel-corrections-${system}-${typeSegment}${employeeSegment}-${date}.${ext}`;

  // Read the raw CSV through the same adapter path the preview card uses.
  const csvText = await workflow.generateCSV(system as any);

  // Base64 the payload — CopilotDownloadCard expects base64 (it calls atob
  // before constructing the blob). Matches the /api/copilot/generate contract.
  const csv = Buffer.from(csvText, "utf8").toString("base64");

  const copilotResponse: CopilotDownloadResponse = {
    type: "download",
    system,
    employeeCount: workflow.preview.employeeCount,
    correctionCount: workflow.preview.violationCount,
    csv: { content: csv, filename, mimeType: "text/csv" },
  };

  return {
    // Model-facing: just enough for a one-liner confirmation.
    exported: true,
    system,
    employeesAffected: workflow.preview.employeeCount,
    correctionCount: workflow.preview.violationCount,
    // Side-channel: the loop turns this into a download card.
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
  estimate_paga_exposure: estimatePagaExposure,
  compare_to_previous_check: compareToPreviousCheck,
  prepare_corrections: prepareCorrections,
  export_corrections: exportCorrections,
};

/**
 * Dispatch a tool call by name. Always resolves (never throws): an unknown
 * tool or a thrown executor becomes `{ error }` so the model can recover or
 * explain instead of crashing the request.
 */
export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  ctx: AgentToolContext,
): Promise<Record<string, unknown>> {
  const executor = TOOL_EXECUTORS[name];
  if (!executor) {
    return { error: `Unknown tool: ${name}` };
  }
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
        "Get a summary of compliance violations in the current check — counts, employees affected, estimated back pay, and a breakdown by type. Use this first to understand what's wrong before answering or preparing fixes. Optionally filter by violation type or severity.",
      parameters: {
        type: "object",
        properties: {
          violationType: {
            type: "string",
            enum: VIOLATION_TYPE_ENUM,
            description: "Optional: restrict to one violation category.",
          },
          severity: {
            type: "string",
            enum: SEVERITY_ENUM,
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
        "Get every violation for ONE specific employee by name (partial match allowed). Use when the user asks about a particular person's pay. Returns only that employee's violations, not the whole check.",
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
        "Search the labor law knowledge base (CA Labor Code, NY Labor Law, Ohio Revised Code, PA statutes) for statute text relevant to a question. Use when the user asks WHY something is illegal or what a law requires. Returns statute excerpts; citations are shown to the user automatically.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description:
              "What to look up, e.g. 'meal break premium requirement' or 'daily overtime threshold'.",
          },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "estimate_paga_exposure",
      description:
        "Estimate the employer's PAGA (Private Attorneys General Act) civil-penalty exposure for the current check, including the 75% LWDA / 25% employee split. Use when the user asks about legal/financial risk or penalties. Optionally scope to one violation type.",
      parameters: {
        type: "object",
        properties: {
          violationType: {
            type: "string",
            enum: VIOLATION_TYPE_ENUM,
            description: "Optional: scope the exposure estimate to one type.",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "compare_to_previous_check",
      description:
        "Compare the current check against the user's previous check — compliance-score change, violation-count change, and per-type deltas. Use when the user asks whether things improved or got worse over time.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_corrections",
      description:
        "Prepare a payroll correction preview for a violation type. This builds a preview card the user can then download as a CSV / employee notifications. Call this when the user wants to FIX, correct, resolve, or generate corrections for violations. After calling it, stop and let the user review the preview — do not call other tools.",
      parameters: {
        type: "object",
        properties: {
          violationType: {
            type: "string",
            enum: VIOLATION_TYPE_ENUM,
            description:
              "The violation type to correct. Omit only if the user clearly wants all violations corrected at once.",
          },
          state: {
            type: "string",
            description:
              "Two-letter state code. Defaults to the check's detected state.",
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
        "Generate a correction CSV file ready for direct import into the user's payroll system and deliver it as a download. Use this when the user asks to EXPORT, DOWNLOAD, or GENERATE a file — this skips the preview card and delivers the file immediately. Supports adp, gusto, paychex, workday, quickbooks, generic. Optional filters: violationType (one of the categories above) and employeeName (partial match).",
      parameters: {
        type: "object",
        properties: {
          system: {
            type: "string",
            enum: [...PAYROLL_SYSTEM_ENUM],
            description: "Target payroll system for the CSV format.",
          },
          violationType: {
            type: "string",
            enum: VIOLATION_TYPE_ENUM,
            description:
              "Optional — export only one violation category instead of all.",
          },
          employeeName: {
            type: "string",
            description:
              "Optional — partial employee name match, exports only that person's corrections.",
          },
          state: {
            type: "string",
            description:
              "Two-letter state code (CA, NY, OH, PA). Defaults to the check's detected state.",
          },
        },
        required: ["system"],
      },
    },
  },
];

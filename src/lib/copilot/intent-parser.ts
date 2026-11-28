/**
 * Intent Parser for Compliance Copilot (India)
 *
 * Parses natural-language commands into structured intents using deterministic
 * regex matching. No LLM call, no US state mapping, no external dependencies
 * beyond the shared performance counters.
 */

import { recordCacheHit, recordCacheMiss } from "@/lib/performance-monitor";

export type IntentType =
  | "fix"
  | "show"
  | "generate_csv"
  | "explain"
  | "payroll"
  | "generic";

export type IntentAction =
  | "fix"
  | "show"
  | "generate_csv"
  | "explain"
  | "payroll"
  | "generic"
  | null;

export interface ParsedIntent {
  type: IntentType;
  violationType: string | null;
  action: IntentAction;
  confidence: number;
  rawCommand: string;
  /** Indian state / union territory name, when the command mentions one. */
  state?: string;
}

/** India violation categories understood by the copilot. */
export const SUPPORTED_VIOLATION_TYPES = [
  "pf_shortfall",
  "esi_shortfall",
  "tds_shortfall",
  "gratuity_shortfall",
  "bonus_shortfall",
  "minimum_wage",
  "working_hours",
  "recordkeeping",
] as const;

/** Common phrasings → canonical India violation type. */
export const VIOLATION_TYPE_MAPPING: Record<string, string> = {
  pf: "pf_shortfall",
  epf: "pf_shortfall",
  "provident fund": "pf_shortfall",
  "pf shortfall": "pf_shortfall",
  "epf shortfall": "pf_shortfall",
  esi: "esi_shortfall",
  "employees state insurance": "esi_shortfall",
  "employee state insurance": "esi_shortfall",
  "esi shortfall": "esi_shortfall",
  tds: "tds_shortfall",
  "tax deducted at source": "tds_shortfall",
  "tds shortfall": "tds_shortfall",
  gratuity: "gratuity_shortfall",
  "gratuity shortfall": "gratuity_shortfall",
  bonus: "bonus_shortfall",
  "bonus shortfall": "bonus_shortfall",
  "minimum wage": "minimum_wage",
  "min wage": "minimum_wage",
  minwage: "minimum_wage",
  wages: "minimum_wage",
  "working hours": "working_hours",
  overtime: "working_hours",
  "over time": "working_hours",
  hours: "working_hours",
  recordkeeping: "recordkeeping",
  "record keeping": "recordkeeping",
  "record-keeping": "recordkeeping",
  payslip: "recordkeeping",
  paystub: "recordkeeping",
  "payroll records": "recordkeeping",
};

/** All Indian states and union territories (free-form, title case). */
export const INDIA_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Puducherry",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Andaman and Nicobar Islands",
] as const;

/** Short forms frequently used in commands. */
export const STATE_ALIASES: Record<string, string> = {
  up: "Uttar Pradesh",
  mp: "Madhya Pradesh",
  nct: "Delhi",
  delhi: "Delhi",
  ncr: "Delhi",
  pondicherry: "Puducherry",
  orissa: "Odisha",
  jnk: "Jammu and Kashmir",
};

const INTENT_CACHE_LIMIT = 100;
const intentCache = new Map<string, ParsedIntent>();

function getCacheKey(message: string): string {
  return message.trim().toLowerCase();
}

function getCachedIntent(key: string): ParsedIntent | null {
  if (!intentCache.has(key)) return null;
  const cached = intentCache.get(key) || null;
  if (cached) {
    intentCache.delete(key);
    intentCache.set(key, cached);
  }
  return cached;
}

function setCachedIntent(key: string, value: ParsedIntent): void {
  intentCache.set(key, value);
  if (intentCache.size > INTENT_CACHE_LIMIT) {
    const oldestKey = intentCache.keys().next().value;
    if (oldestKey) intentCache.delete(oldestKey);
  }
}

/** Normalize an Indian state name / abbreviation to its canonical form. */
export function normalizeIndianState(state: string | null): string | null {
  if (!state) return null;
  const normalized = state.toLowerCase().trim();
  const alias = STATE_ALIASES[normalized];
  if (alias) return alias;
  const match = INDIA_STATES.find((s) => s.toLowerCase() === normalized);
  return match ?? null;
}

function extractState(message: string): string | null {
  // Longest aliases first so "Tamil Nadu" wins over "Nadu" style substrings.
  const aliases = [...Object.keys(STATE_ALIASES), ...INDIA_STATES].sort(
    (a, b) => b.length - a.length,
  );
  for (const alias of aliases) {
    const pattern = new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (pattern.test(message)) {
      return normalizeIndianState(alias);
    }
  }
  return null;
}

function normalizeViolationType(type: string | null): string | null {
  if (!type) return null;
  const normalized = type.toLowerCase().trim();
  const mapped = VIOLATION_TYPE_MAPPING[normalized];
  if (mapped) return mapped;
  if (
    (SUPPORTED_VIOLATION_TYPES as readonly string[]).includes(normalized)
  ) {
    return normalized;
  }
  return null;
}

function extractViolationType(message: string): string | null {
  const patterns = Object.keys(VIOLATION_TYPE_MAPPING).sort(
    (a, b) => b.length - a.length,
  );
  for (const pattern of patterns) {
    const regex = new RegExp(
      `\\b${pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
      "i",
    );
    if (regex.test(message)) return VIOLATION_TYPE_MAPPING[pattern];
  }
  // Canonical names such as "pf_shortfall" may appear verbatim.
  for (const type of SUPPORTED_VIOLATION_TYPES) {
    const regex = new RegExp(`\\b${type.replace(/_/g, "[ _-]")}\\b`, "i");
    if (regex.test(message)) return type;
  }
  return null;
}

function determineAction(message: string): IntentAction {
  const lower = message.toLowerCase();

  if (/\b(?:generate|create|export|download|make)\s+(?:a\s+)?(?:csv|excel|spreadsheet|file)\b/i.test(lower)) {
    return "generate_csv";
  }
  if (/\b(?:fix|correct|resolve|address|remediate|settle)\b/i.test(lower)) {
    return "fix";
  }
  if (/\b(?:show|list|display|view|what|which|find|tell)\b/i.test(lower)) {
    return "show";
  }
  if (/\b(?:explain|why|meaning|describe|understand)\b/i.test(lower)) {
    return "explain";
  }
  if (
    /\b(?:payroll|run payroll|compute payroll|net pay|deductions)\b/i.test(
      lower,
    )
  ) {
    return "payroll";
  }

  return null;
}

function determineIntentType(action: IntentAction, violationType: string | null): IntentType {
  if (
    action === "fix" ||
    action === "show" ||
    action === "generate_csv" ||
    action === "explain" ||
    action === "payroll"
  ) {
    return action;
  }
  return violationType ? "show" : "generic";
}

function calculateConfidence(
  type: IntentType,
  state: string | null,
  violationType: string | null,
  action: IntentAction,
): number {
  if (type === "generic") return 0;
  let confidence = 0.45;
  if (violationType) confidence += 0.2;
  if (state) confidence += 0.1;
  if (action) confidence += 0.2;
  // Payroll/explain requests are valid even without a violation type.
  if (type === "payroll" && !violationType) confidence += 0.15;
  if (type === "explain" && !violationType) confidence += 0.1;
  return Math.min(confidence, 1);
}

/** Parse a user message into a structured, India-focused intent. */
export function parseIntent(message: string): ParsedIntent {
  const cacheKey = getCacheKey(message);
  const cached = getCachedIntent(cacheKey);
  if (cached) {
    recordCacheHit("copilot_intent_parser");
    return cached;
  }
  recordCacheMiss("copilot_intent_parser");

  const rawCommand = message.trim();
  const state = extractState(rawCommand);
  const violationType = extractViolationType(rawCommand);
  const action = determineAction(rawCommand);
  const type = determineIntentType(action, violationType);
  const confidence = calculateConfidence(type, state, violationType, action);

  const parsed: ParsedIntent = {
    type,
    violationType,
    action,
    confidence,
    rawCommand,
    ...(state ? { state } : {}),
  };

  setCachedIntent(cacheKey, parsed);
  return parsed;
}

/**
 * Whether the chat route should take the deterministic copilot path.
 * A specific India violation type plus a clear action is enough — an explicit
 * state is optional because most commands refer to the whole check.
 */
export function isActionableIntent(intent: ParsedIntent): boolean {
  if (intent.confidence < 0.75) return false;
  if (!intent.violationType) return false;
  if (
    intent.action !== "fix" &&
    intent.action !== "show" &&
    intent.action !== "generate_csv"
  ) {
    return false;
  }
  return (
    intent.type === "fix" ||
    intent.type === "show" ||
    intent.type === "generate_csv"
  );
}

/** Human-readable description used in logs and debug tooling. */
export function describeIntent(intent: ParsedIntent): string {
  if (intent.type === "generic") {
    return "Unable to understand command. Try: \"Fix PF shortfall violations\"";
  }
  const subject = intent.violationType?.replace(/_/g, " ") ?? "payroll";
  const parts: string[] = [];
  if (intent.action === "fix") parts.push(`Fix ${subject}`);
  else if (intent.action === "show") parts.push(`Show ${subject}`);
  else if (intent.action === "generate_csv") parts.push(`Generate CSV for ${subject}`);
  else if (intent.action === "explain") parts.push(`Explain ${subject}`);
  else if (intent.action === "payroll") parts.push("Run payroll");
  else parts.push(subject);
  if (intent.state) parts.push(`in ${intent.state}`);
  return parts.join(" ");
}

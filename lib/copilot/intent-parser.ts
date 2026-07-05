/**
 * Intent Parser for Compliance Copilot
 *
 * Parses natural language commands into structured intents for the copilot system.
 * Uses regex pattern matching (not LLM) for deterministic, fast parsing.
 */

import { recordCacheHit, recordCacheMiss } from "@/lib/performance-monitor";

export interface ParsedIntent {
  type: "query" | "fix" | "generate" | "unknown";
  state: string | null;
  violationType: string | null;
  action: "show" | "fix" | "generate_csv" | null;
  confidence: number;
  rawCommand: string;
}

/**
 * State normalization mapping
 * Maps various state name formats to their 2-letter code
 */
const STATE_MAPPING: Record<string, string> = {
  california: "CA",
  calif: "CA",
  ca: "CA",
  "new york": "NY",
  ny: "NY",
  ohio: "OH",
  oh: "OH",
  pennsylvania: "PA",
  pa: "PA",
};

/**
 * Violation type normalization mapping
 * Maps various violation type formats to their normalized names
 */
const VIOLATION_TYPE_MAPPING: Record<string, string> = {
  overtime: "overtime",
  ot: "overtime",
  "over time": "overtime",
  overtimes: "overtime",
  "minimum wage": "minimum_wage",
  "min wage": "minimum_wage",
  minwage: "minimum_wage",
  "wage violation": "minimum_wage",
  "meal break": "meal_rest_break",
  "rest break": "meal_rest_break",
  breaks: "meal_rest_break",
  "meal and rest": "meal_rest_break",
  "meal/rest": "meal_rest_break",
  "waiting time": "waiting_time",
  "final wages": "waiting_time",
  "final paycheck": "waiting_time",
  "late final pay": "waiting_time",
  paystub: "paystub",
  "pay stub": "paystub",
  "wage statement": "paystub",
  "itemized statement": "paystub",
  classification: "classification",
  "worker classification": "classification",
  "employee classification": "classification",
  misclassification: "misclassification",
  "1099": "misclassification",
  "independent contractor": "misclassification",
  "exempt misclassification": "misclassification",
  deductions: "deductions",
  "illegal deduction": "deductions",
  "wage deduction": "deductions",
  "uniform cost": "deductions",
  "sick leave": "sick_leave",
  "sick pay": "sick_leave",
  "paid sick": "sick_leave",
  "sick time": "sick_leave",
  "piece rate": "piece_rate",
  piecework: "piece_rate",
  "piece work": "piece_rate",
  "split shift": "split_shift",
  "split-shift": "split_shift",
  "split shift premium": "split_shift",
};

/**
 * V1 supported states
 */
const SUPPORTED_STATES = ["CA", "NY", "OH", "PA"];

/**
 * V1 supported violation types
 */
const SUPPORTED_VIOLATION_TYPES = [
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
    if (oldestKey) {
      intentCache.delete(oldestKey);
    }
  }
}

/**
 * Normalize state names to 2-letter codes
 */
function normalizeState(state: string | null): string | null {
  if (!state) return null;

  const normalized = state.toLowerCase().trim();
  const mapped = STATE_MAPPING[normalized];

  if (mapped && SUPPORTED_STATES.includes(mapped)) {
    return mapped;
  }

  // Check if it's already a valid 2-letter code
  const upperState = state.toUpperCase().trim();
  if (SUPPORTED_STATES.includes(upperState)) {
    return upperState;
  }

  return null;
}

/**
 * Normalize violation type names
 */
function normalizeViolationType(type: string | null): string | null {
  if (!type) return null;

  const normalized = type.toLowerCase().trim();
  const mapped = VIOLATION_TYPE_MAPPING[normalized];

  if (mapped && SUPPORTED_VIOLATION_TYPES.includes(mapped)) {
    return mapped;
  }

  // Check if it's already a valid type
  if (SUPPORTED_VIOLATION_TYPES.includes(normalized)) {
    return normalized;
  }

  return null;
}

/**
 * Extract state from message using flexible pattern matching
 */
function extractState(message: string): string | null {
  // Try to find state mentions in a more flexible way
  for (const [pattern, code] of Object.entries(STATE_MAPPING)) {
    const patternRegex = new RegExp(`\\b${pattern}\\b`, "i");
    if (patternRegex.test(message)) {
      return code;
    }
  }

  // Check for 2-letter codes
  const codePattern = /\b(CA|NY|OH|PA)\b/i;
  const match = message.match(codePattern);
  if (match) {
    return match[1].toUpperCase();
  }

  return null;
}

/**
 * Extract violation type from message
 */
function extractViolationType(message: string): string | null {
  // Try exact pattern matches first
  for (const [pattern, normalized] of Object.entries(VIOLATION_TYPE_MAPPING)) {
    const patternRegex = new RegExp(
      `\\b${pattern.replace(/\//g, "\\/")}\\b`,
      "i",
    );
    if (patternRegex.test(message)) {
      return normalized;
    }
  }

  return null;
}

/**
 * Determine action type from message
 */
function determineAction(
  message: string,
): "show" | "fix" | "generate_csv" | null {
  const messageLower = message.toLowerCase();

  if (/\b(?:fix|address|correct|resolve|handle)\b/i.test(messageLower)) {
    return "fix";
  }

  if (/\b(?:show|list|display|view|what|find)\b/i.test(messageLower)) {
    return "show";
  }

  if (
    /\b(?:generate|create|export)\s+(?:csv|excel|spreadsheet)\b/i.test(
      messageLower,
    )
  ) {
    return "generate_csv";
  }

  // If no action verb, but we have a state and type, assume 'fix'
  if (/\b(?:violations?|corrections?)\b/i.test(messageLower)) {
    if (messageLower.includes("fix")) {
      return "fix";
    }
    if (messageLower.includes("show") || messageLower.includes("what")) {
      return "show";
    }
  }

  return null;
}

/**
 * Determine intent type based on extracted components
 */
function determineIntentType(
  action: string | null,
  state: string | null,
  violationType: string | null,
): "query" | "fix" | "generate" | "unknown" {
  if (action === "show") return "query";
  if (action === "fix") return "fix";
  if (action === "generate_csv") return "generate";

  // Infer from context
  if (state && violationType) {
    // If we have both state and type, it's likely a fix request
    return "fix";
  }

  return "unknown";
}

/**
 * Calculate confidence score based on what was successfully extracted
 */
function calculateConfidence(
  intentType: string,
  state: string | null,
  violationType: string | null,
  action: string | null,
): number {
  if (intentType === "unknown") return 0;

  let confidence = 0.5; // Base score

  // Add points for each component found
  if (state) confidence += 0.2;
  if (violationType) confidence += 0.2;
  if (action) confidence += 0.1;

  return Math.min(confidence, 1.0);
}

/**
 * Main function to parse user message into structured intent
 */
export function parseIntent(message: string): ParsedIntent {
  const cacheKey = getCacheKey(message);
  const cached = getCachedIntent(cacheKey);
  if (cached) {
    recordCacheHit("copilot_intent_parser");
    return cached;
  }
  recordCacheMiss("copilot_intent_parser");

  const rawCommand = message.trim();

  // Extract components
  const state = extractState(rawCommand);
  const violationType = extractViolationType(rawCommand);
  const action = determineAction(rawCommand);

  // Determine intent type
  const type = determineIntentType(action, state, violationType);

  // Calculate confidence
  const confidence = calculateConfidence(type, state, violationType, action);

  const parsed = {
    type: type as "query" | "fix" | "generate" | "unknown",
    state,
    violationType,
    action,
    confidence,
    rawCommand,
  };

  setCachedIntent(cacheKey, parsed);

  return parsed;
}

/**
 * Check if an intent is "actionable" (high confidence and complete)
 * Used to determine if we should route to copilot vs fallback to GPT
 */
export function isActionableIntent(intent: ParsedIntent): boolean {
  // High confidence required
  if (intent.confidence < 0.8) return false;

  // Must have state and violation type
  if (!intent.state || !intent.violationType) return false;

  // Must have a recognized action
  if (!intent.action) return false;

  // Type must not be unknown
  if (intent.type === "unknown") return false;

  return true;
}

/**
 * Get a human-readable description of the parsed intent
 */
export function describeIntent(intent: ParsedIntent): string {
  if (intent.type === "unknown") {
    return 'Unable to understand command. Try: "Fix [violation type] for [state]"';
  }

  const parts = [];

  if (intent.action === "fix") {
    parts.push(`Fix ${intent.violationType?.replace(/_/g, " ")}`);
  } else if (intent.action === "show") {
    parts.push(`Show ${intent.violationType?.replace(/_/g, " ")}`);
  } else if (intent.action === "generate_csv") {
    parts.push(`Generate CSV for ${intent.violationType?.replace(/_/g, " ")}`);
  }

  if (intent.state) {
    parts.push(`in ${intent.state}`);
  }

  return parts.join(" ");
}

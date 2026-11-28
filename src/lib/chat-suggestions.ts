import type { Violation } from "@/types/database";

function titleCase(s: string): string {
  return s.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1));
}

/** Suggested follow-up questions for the India compliance chat. */
export function generateSuggestions(violations: Violation[]): string[] {
  if (!violations || violations.length === 0) return [];

  const severityOrder = { critical: 3, high: 2, medium: 1, low: 0 } as const;
  const sorted = [...violations].sort(
    (a, b) =>
      (severityOrder[b.severity] ?? 0) - (severityOrder[a.severity] ?? 0),
  );

  const top = sorted.slice(0, Math.min(sorted.length, 10));
  const types = new Set<string>();
  const typeCounts: Record<string, number> = {};
  let state: string | null = null;

  for (const v of top) {
    if (v.violation_type) {
      types.add(v.violation_type);
      typeCounts[v.violation_type] = (typeCounts[v.violation_type] || 0) + 1;
    }
    if (!state && v.industry_context) state = v.industry_context;
  }

  const questions: string[] = [];
  const add = (q: string) => {
    if (!questions.includes(q)) questions.push(q);
  };
  const stateLabel = state ? titleCase(state) : "India";

  const pf = types.has("pf_shortfall");
  const esi = types.has("esi_shortfall");
  const tds = types.has("tds_shortfall");
  const gratuity = types.has("gratuity_shortfall");
  const bonus = types.has("bonus_shortfall");
  const minimumWage = types.has("minimum_wage");

  if (pf) {
    const count = typeCounts["pf_shortfall"] || 0;
    add(
      `You have ${count} PF shortfalls. What does the EPF Scheme require?`,
    );
    add("How do I calculate employee and employer PF contributions?");
  }
  if (esi) {
    add("What is the ESI wage ceiling and who must be covered?");
    add("How do I fix ESI deduction shortfalls?");
  }
  if (tds) {
    add("How is monthly TDS on salary calculated under Section 192?");
  }
  if (gratuity) {
    add("How is gratuity accrual calculated under the Gratuity Act?");
  }
  if (bonus) {
    add("What is the statutory minimum bonus under the Bonus Act?");
  }
  if (minimumWage) {
    const count = typeCounts["minimum_wage"] || 0;
    add(
      `You have ${count} minimum-wage findings. What is the notified minimum wage in ${stateLabel}?`,
    );
    add("How do I pay arrears for minimum-wage shortfalls?");
  }

  add("Show me a step-by-step fix for my top findings");
  return questions.slice(0, 5);
}

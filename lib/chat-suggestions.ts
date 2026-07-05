import type { Violation } from "@/types/database";

function extractStateFromCitation(citation: string | null): string | null {
  if (!citation) return null;
  const c = citation.toLowerCase();
  if (c.startsWith("ca ") || c.includes("ca labor") || c.includes("iwc") || c.includes("dlse")) return "California";
  if (c.startsWith("ny ") || c.includes("ny labor")) return "New York";
  if (c.startsWith("oh ") || c.includes("ohio rev") || c.includes("orc")) return "Ohio";
  if (c.startsWith("pa ") || c.includes("pennsylvania") || c.includes("43 p.s")) return "Pennsylvania";
  return null;
}

function titleCase(s: string): string {
  return s.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1));
}

export function generateSuggestions(violations: Violation[]): string[] {
  if (!violations || violations.length === 0) return [];

  // Prioritize by severity
  const severityOrder = { critical: 3, high: 2, medium: 1, low: 0 } as const;
  const sorted = [...violations].sort(
    (a, b) =>
      (severityOrder[b.severity] ?? 0) - (severityOrder[a.severity] ?? 0)
  );

  const top = sorted.slice(0, Math.min(sorted.length, 10));
  const types = new Set<string>();
  const typeCounts: Record<string, number> = {};
  let state: string | null = null;
  let hasCombo = false;
  let industryContext: string | null = null;

  for (const v of top) {
    if (v.violation_type) types.add(v.violation_type);
    if (v.violation_type) {
      typeCounts[v.violation_type] = (typeCounts[v.violation_type] || 0) + 1;
    }
    if (!state) state = extractStateFromCitation(v.law_citation);
    if (v.combo_violations && v.combo_violations.length > 0) hasCombo = true;
    if (!industryContext && v.industry_context)
      industryContext = v.industry_context;
  }

  const questions: string[] = [];
  const stateLabel = state ? titleCase(state) : "California";

  // Map violation types to suggested questions
  const add = (q: string) => {
    if (!questions.includes(q)) questions.push(q);
  };

  if (types.has("overtime")) {
    const count = typeCounts["overtime"] || 0;
    if (count > 0)
      add(
        `You have ${count} overtime violations. What are ${stateLabel}'s overtime rules?`
      );
    add(`What are ${stateLabel}'s overtime rules?`);
    add("How do I calculate overtime backpay?");
  }

  if (types.has("minimum_wage")) {
    const count = typeCounts["minimum_wage"] || 0;
    if (count > 0)
      add(
        `You have ${count} minimum wage violations. What is the current minimum wage in ${stateLabel}?`
      );
    add(`What is the current minimum wage in ${stateLabel}?`);
    add("How do I fix minimum wage violations?");
  }

  if (types.has("misclassification")) {
    const count = typeCounts["misclassification"] || 0;
    if (count > 0)
      add(
        `You have ${count} misclassification issues. Explain the penalty for misclassification in ${stateLabel}`
      );
    add(`Explain the penalty for misclassification in ${stateLabel}`);
    add("What's the difference between W-2 and 1099?");
  }

  if (types.has("meal_rest_break")) {
    const count = typeCounts["meal_rest_break"] || 0;
    if (count > 0)
      add(
        `You have ${count} meal/rest break violations. What are ${stateLabel}'s meal and rest break requirements?`
      );
    add(`What are ${stateLabel}'s meal and rest break requirements?`);
  }

  if (types.has("wage_theft")) {
    const count = typeCounts["wage_theft"] || 0;
    if (count > 0)
      add(
        `You have ${count} wage theft issues. What are the penalties for wage theft?`
      );
    add("What are the penalties for wage theft?");
  }

  if (types.has("tip_credit_abuse")) {
    const count = typeCounts["tip_credit_abuse"] || 0;
    if (count > 0)
      add(
        `You have ${count} tip credit issues. How do tip credit rules work and how can I fix violations?`
      );
    add("How do tip credit rules work and how can I fix violations?");
  }

  if (
    types.has("waiting_time") ||
    types.has("final_wages_timing") ||
    types.has("waiting_time_penalty")
  ) {
    const count =
      (typeCounts["waiting_time"] || 0) +
      (typeCounts["final_wages_timing"] || 0) +
      (typeCounts["waiting_time_penalty"] || 0);
    if (count > 0)
      add(
        `You have ${count} waiting time violations. What are the penalties for late final paychecks in ${stateLabel}?`
      );
    add("How do I fix waiting time penalty violations?");
  }

  if (types.has("paystub") || types.has("paystub_violation")) {
    const count = (typeCounts["paystub"] || 0) + (typeCounts["paystub_violation"] || 0);
    if (count > 0)
      add(
        `You have ${count} paystub violations. What must a ${stateLabel} wage statement include?`
      );
    add("How do I fix paystub itemization violations?");
  }

  if (types.has("sick_leave") || types.has("paid_sick_leave")) {
    const count = (typeCounts["sick_leave"] || 0) + (typeCounts["paid_sick_leave"] || 0);
    if (count > 0)
      add(
        `You have ${count} sick leave violations. What are ${stateLabel}'s sick leave accrual requirements?`
      );
    add("How do I fix sick leave violations?");
  }

  if (types.has("deductions") || types.has("illegal_wage_deduction")) {
    const count = (typeCounts["deductions"] || 0) + (typeCounts["illegal_wage_deduction"] || 0);
    if (count > 0)
      add(
        `You have ${count} illegal deduction violations. What deductions are prohibited under ${stateLabel} law?`
      );
    add("How do I reimburse illegal wage deductions?");
  }

  if (
    types.has("piece_rate") ||
    types.has("piece_rate_rest_break") ||
    types.has("piece_rate_minimum_wage")
  ) {
    const count =
      (typeCounts["piece_rate"] || 0) +
      (typeCounts["piece_rate_rest_break"] || 0) +
      (typeCounts["piece_rate_minimum_wage"] || 0);
    if (count > 0)
      add(
        `You have ${count} piece rate violations. How does ${stateLabel} calculate rest break pay for piece rate workers?`
      );
  }

  if (types.has("classification")) {
    const count = typeCounts["classification"] || 0;
    if (count > 0)
      add(
        `You have ${count} classification issues. What is the ABC test for worker classification in ${stateLabel}?`
      );
  }

  if (hasCombo) {
    add("You have multiple violations. What are the combined penalties?");
  }

  if (industryContext) {
    add(
      `Given my industry context (${industryContext}), what should I fix first?`
    );
  }

  // Always include a general fix-it suggestion
  add("Show me a step-by-step fix for my top violations");

  // Limit to max 5 suggestions
  return questions.slice(0, 5);
}

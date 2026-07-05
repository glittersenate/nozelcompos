import { SupportedState } from "../types";
export type { SupportedState };

export interface MinWageEntry {
  year: number;
  amount: number;
  region?: string;
  category?: string;
}

export interface OvertimeRule {
  dailyThreshold?: number;
  dailyDoubleTimeThreshold?: number;
  weeklyThreshold: number;
  dailyMultiplier?: number;
  dailyDoubleTimeMultiplier?: number;
  weeklyMultiplier: number;
  seventhDayRules?: boolean;
}

export interface MealRestBreakRule {
  mealPeriodHours: number;
  mealDurationMinutes: number;
  restBreakMinutes: number;
  premiumPayPerMissedBreak: number;
}

export interface ExemptClassificationRule {
  salaryThreshold: number;
  year: number;
}

export interface StateRule {
  state: string;
  minWage: MinWageEntry[];
  overtime: OvertimeRule;
  mealRestBreaks?: MealRestBreakRule;
  exemptClassification?: ExemptClassificationRule[];
  tipCredit?: {
    eligible: boolean;
    cashWage: number;
    regions?: Record<string, number>;
  };
  commonLoopholes: string[];
  lawCitations: Record<string, string>;
}

export const CA_RULES: StateRule = {
  state: "CA",
  minWage: [
    { year: 2024, amount: 16.0 },
    { year: 2025, amount: 16.5 },
    { year: 2026, amount: 16.9 },
  ],
  overtime: {
    dailyThreshold: 8,
    dailyDoubleTimeThreshold: 12,
    weeklyThreshold: 40,
    dailyMultiplier: 1.5,
    dailyDoubleTimeMultiplier: 2.0,
    weeklyMultiplier: 1.5,
    seventhDayRules: true,
  },
  mealRestBreaks: {
    mealPeriodHours: 5,
    mealDurationMinutes: 30,
    restBreakMinutes: 10,
    premiumPayPerMissedBreak: 1,
  },
  exemptClassification: [
    { year: 2024, salaryThreshold: 66560 },
    { year: 2025, salaryThreshold: 68640 },
    { year: 2026, salaryThreshold: 71000 },
  ],
  commonLoopholes: [
    "misclassification_as_outside_salesperson",
    "misclassification_as_independent_contractor",
    "family_member_exemption_abuse",
    "disabled_worker_sub_minimum_wage",
    "local_ordinance_avoidance",
    "off_the_clock_work",
    "bonus_miscalculation",
    "alternative_workweek_abuse_without_election",
    "on_duty_meal_without_proper_agreement",
    "meal_break_waiver_pressure",
    "auto_deduct_meals_without_relief",
    "improper_break_timing",
    "exempt_misclassification",
  ],
  lawCitations: {
    minWage: "CA Labor Code §1182.12",
    overtime: "CA Labor Code §510(a)",
    mealBreaks: "CA Labor Code §512",
    restBreaks: "CA Labor Code §226.1",
    misclassification: "CA Labor Code §2802",
    exemptClassification: "CA Labor Code §515",
    pieceRate: "CA Labor Code §226.2, §1194",
  },
};

// Placeholders pending the NY, OH, PA compliance data-population phase.
export const NY_RULES: StateRule = {
  state: "NY",
  minWage: [
    // NYC
    { year: 2024, amount: 16.0, region: "nyc" },
    { year: 2025, amount: 16.5, region: "nyc" },
    { year: 2026, amount: 17.0, region: "nyc" },
    // Long Island / Westchester
    { year: 2024, amount: 16.0, region: "long_island_westchester" },
    { year: 2025, amount: 16.5, region: "long_island_westchester" },
    { year: 2026, amount: 17.0, region: "long_island_westchester" },
    // Remainder
    { year: 2024, amount: 15.0, region: "remainder" },
    { year: 2025, amount: 15.5, region: "remainder" },
    { year: 2026, amount: 16.0, region: "remainder" },
    // Default statewide rate for unparameterized region queries
    { year: 2024, amount: 15.0 },
    { year: 2025, amount: 15.5 },
    { year: 2026, amount: 16.0 },
  ],
  overtime: {
    weeklyThreshold: 40,
    weeklyMultiplier: 1.5,
  },
  mealRestBreaks: {
    mealPeriodHours: 6,
    mealDurationMinutes: 30,
    restBreakMinutes: 0,
    premiumPayPerMissedBreak: 0,
  },
  exemptClassification: [
    { year: 2024, salaryThreshold: 62400 },
    { year: 2025, salaryThreshold: 64350 },
    { year: 2026, salaryThreshold: 66300 },
  ],
  commonLoopholes: [
    "spread_of_hours_violations",
    "wage_theft_prevention_act_notice_failure",
    "frequency_of_pay_violations",
    "misclassification_as_independent_contractor",
  ],
  lawCitations: {
    minWage: "NY Labor Law §§650-665",
    overtime: "12 NYCRR §142-2.2",
    mealBreaks: "NY Labor Law §162",
    exemptClassification: "12 NYCRR §142-2.14",
    pieceRate: "NY Labor Law §191",
  },
};

export const OH_RULES: StateRule = {
  state: "OH",
  minWage: [
    { year: 2024, amount: 10.45 },
    { year: 2025, amount: 10.70 },
    { year: 2026, amount: 11.00 },
  ],
  overtime: {
    weeklyThreshold: 40,
    weeklyMultiplier: 1.5,
  },
  exemptClassification: [
    { year: 2024, salaryThreshold: 43888 },
    { year: 2025, salaryThreshold: 58656 },
    { year: 2026, salaryThreshold: 58656 },
  ],
  commonLoopholes: [
    "tip_credit_misuse",
    "misclassification_as_independent_contractor",
    "off_the_clock_work",
  ],
  lawCitations: {
    minWage: "Ohio Rev. Code §4111.02",
    overtime: "Ohio Rev. Code §4111.03",
    frequencyOfPay: "Ohio Rev. Code §4113.15",
  },
};

export const PA_RULES: StateRule = {
  state: "PA",
  minWage: [
    { year: 2024, amount: 7.25 },
    { year: 2025, amount: 7.25 },
    { year: 2026, amount: 7.25 },
  ],
  overtime: {
    weeklyThreshold: 40,
    weeklyMultiplier: 1.5,
  },
  exemptClassification: [
    { year: 2024, salaryThreshold: 43888 },
    { year: 2025, salaryThreshold: 58656 },
    { year: 2026, salaryThreshold: 58656 },
  ],
  commonLoopholes: [
    "misclassification_as_independent_contractor",
    "wage_payment_and_collection_law_violations",
    "tip_credit_misuse",
  ],
  lawCitations: {
    minWage: "PA Minimum Wage Act (43 P.S. §333.104)",
    overtime: "PA Minimum Wage Act (43 P.S. §333.104(c))",
    frequencyOfPay: "PA Wage Payment and Collection Law (43 P.S. §260.3)",
  },
};

export const STATE_RULES: Record<SupportedState, StateRule> = {
  CA: CA_RULES,
  NY: NY_RULES,
  OH: OH_RULES,
  PA: PA_RULES,
};

export function getMinWageForState(
  state: SupportedState | string,
  year: number,
  region?: string,
): number | null {
  const rules = STATE_RULES[state as SupportedState];
  if (!rules) return null;

  let entry = rules.minWage.find((m) => {
    if (m.year !== year) return false;
    if (region && m.region && m.region !== region) return false;
    if (region && m.region === region) return true;
    if (!region && !m.region) return true;
    return false;
  });

  if (!entry) {
    entry = rules.minWage.find((m) => m.year === year);
  }

  return entry?.amount ?? null;
}

export function getOvertimeRules(state: SupportedState | string): OvertimeRule | null {
  const rules = STATE_RULES[state as SupportedState];
  if (!rules) return null;
  return rules.overtime ?? null;
}

export function getMealRestBreakRules(state: SupportedState | string): MealRestBreakRule | null {
  const rules = STATE_RULES[state as SupportedState];
  if (!rules) return null;
  return rules.mealRestBreaks ?? null;
}

export function getExemptClassificationRules(
  state: SupportedState | string,
  year: number = 2026,
): ExemptClassificationRule | null {
  const rules = STATE_RULES[state as SupportedState];
  if (!rules) return null;
  if (!rules.exemptClassification) return null;

  let rule_for_year = rules.exemptClassification.find((r) => r.year === year);
  if (!rule_for_year) {
    rule_for_year = rules.exemptClassification.sort(
      (a, b) => b.year - a.year,
    )[0];
  }
  return rule_for_year ?? null;
}

export function generatePaymentDeadline(): string {
  const deadline = new Date();
  deadline.setDate(deadline.getDate() + 30);
  return deadline.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export const fixTemplates: Record<
  string,
  (params: Record<string, any>) => string
> = {
  minimum_wage: (params) => {
    const {
      employeeName,
      currentRate,
      requiredRate,
      hoursWorked,
      backWages,
      state,
      deadline,
    } = params;
    let fix = `1. Immediately increase hourly rate from $${currentRate.toFixed(
      2,
    )}/hr to $${requiredRate.toFixed(2)}/hr. `;
    fix += `2. Calculate back wages: ($${requiredRate.toFixed(
      2,
    )}/hr - $${currentRate.toFixed(2)}/hr) × ${hoursWorked} hours = $${backWages.toFixed(
      2,
    )} back wages due. `;
    fix += `3. Pay back wages to ${employeeName} by the next regular pay period or within 30 days. `;
    fix += `4. Keep detailed records of the correction payment.`;
    return fix;
  },
  pattern_matched: (params) => {
    const { employeeName, violationType, state } = params;
    return `1. Conduct immediate internal audit of payroll data for ${employeeName}. 2. Re-calculate actual hours and wages based on timesheets. 3. Correct the ${violationType} violation according to ${state} labor laws.`;
  },
};

export function formatBackWagesInstruction(
  employeeName: string,
  amount: number,
  deadline: string,
): string {
  return `Pay back wages of $${amount.toFixed(2)} to ${employeeName} by ${deadline}.`;
}

export function formatRateChangeInstruction(
  employeeName: string,
  oldRate: number,
  newRate: number,
): string {
  return `Update pay rate for ${employeeName} from $${oldRate.toFixed(2)}/hr to $${newRate.toFixed(2)}/hr.`;
}

export function formatOvertimeCalculation(
  regularRate: number,
  otHours: number,
  multiplier: number,
): string {
  const otRate = regularRate * multiplier;
  const totalOt = otRate * otHours;
  return `OT Rate: $${otRate.toFixed(2)}/hr ($${regularRate.toFixed(2)} × ${multiplier}) for ${otHours} hours. Total OT Due: $${totalOt.toFixed(2)}`;
}

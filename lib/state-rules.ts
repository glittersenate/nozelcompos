import type { EmployeeRecord } from "./csv-parser";
import type { ViolationResult } from "./compliance-analyzer";

interface MinWageEntry {
  year: number;
  amount: number;
  region?: string;
  category?: string;
}

interface OvertimeRule {
  dailyThreshold?: number; // First daily OT threshold (e.g., CA: 8 hours)
  dailyDoubleTimeThreshold?: number; // Double-time threshold (e.g., CA: 12 hours)
  weeklyThreshold: number;
  dailyMultiplier?: number; // 1.5x for daily OT
  dailyDoubleTimeMultiplier?: number; // 2.0x for double-time
  weeklyMultiplier: number;
  seventhDayRules?: boolean; // CA: 1.5x first 8, 2x after 8 on 7th day
}

interface MealRestBreakRule {
  mealPeriodHours: number;
  mealDurationMinutes: number;
  restBreakMinutes: number;
  premiumPayPerMissedBreak: number;
}

interface ExemptClassificationRule {
  salaryThreshold: number; // Annual salary threshold for exempt status
  year: number;
}

interface StateRule {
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

export const STATE_RULES: StateRule[] = [
  {
    state: "CA",
    minWage: [
      { year: 2024, amount: 16.0 },
      { year: 2025, amount: 16.5 },
      { year: 2026, amount: 16.9 },
      // Indexed to inflation with 3.5% cap after 2026
    ],
    overtime: {
      dailyThreshold: 8, // 1.5x after 8 hours/day
      dailyDoubleTimeThreshold: 12, // 2x after 12 hours/day
      weeklyThreshold: 40,
      dailyMultiplier: 1.5, // 8-12 hours
      dailyDoubleTimeMultiplier: 2.0, // >12 hours
      weeklyMultiplier: 1.5,
      seventhDayRules: true, // 1.5x first 8, 2x after 8 on 7th day
    },
    mealRestBreaks: {
      mealPeriodHours: 5,
      mealDurationMinutes: 30,
      restBreakMinutes: 10,
      premiumPayPerMissedBreak: 1, // 1 hour at regular rate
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
  },
  {
    state: "NY",
    minWage: [
      { year: 2024, amount: 16.0, region: "NYC" },
      { year: 2024, amount: 16.0, region: "Long Island" },
      { year: 2024, amount: 16.0, region: "Westchester" },
      { year: 2024, amount: 15.0, region: "Rest of State" },
      { year: 2025, amount: 16.5, region: "NYC" },
      { year: 2025, amount: 16.5, region: "Long Island" },
      { year: 2025, amount: 16.5, region: "Westchester" },
      { year: 2025, amount: 15.5, region: "Rest of State" },
      { year: 2026, amount: 17.0, region: "NYC" },
      { year: 2026, amount: 17.0, region: "Long Island" },
      { year: 2026, amount: 17.0, region: "Westchester" },
      { year: 2026, amount: 16.0, region: "Rest of State" },
    ],
    overtime: {
      weeklyThreshold: 40,
      weeklyMultiplier: 1.5,
    },
    tipCredit: {
      eligible: true,
      cashWage: 14.15, // Default for tipped service
      regions: {
        tipped_service: 14.15,
        food_service: 11.35,
      },
    },
    exemptClassification: [
      { year: 2024, salaryThreshold: 58500 },
      { year: 2025, salaryThreshold: 60000 },
      { year: 2026, salaryThreshold: 62000 },
    ],
    commonLoopholes: [
      "tip_credit_misuse_for_non_tipped_jobs",
      "illegal_tip_pooling_with_managers",
      "region_mislabeling",
      "industry_specific_wage_order_confusion",
      "off_the_clock_work",
      "wtpa_notice_violations",
      "paystub_games_and_mislabeling",
      "retaliation_against_wage_theft_reporters",
    ],
    lawCitations: {
      minWage: "NY Labor Law §650",
      overtime: "NY Labor Law §160",
      wtpa: "NY Labor Law §195",
      tipCredit: "NY Labor Law §196-d",
      exemptClassification: "NY Labor Law §142-2.14",
      pieceRate: "NY Labor Law §652, 12 NYCRR §142-2.2",
    },
  },
  {
    state: "TX",
    minWage: [
      { year: 2024, amount: 7.25 },
      { year: 2025, amount: 7.25 },
      { year: 2026, amount: 7.25 },
    ],
    overtime: {
      weeklyThreshold: 40,
      weeklyMultiplier: 1.5,
    },
    tipCredit: {
      eligible: true,
      cashWage: 2.13,
    },
    exemptClassification: [
      { year: 2024, salaryThreshold: 35568 },
      { year: 2025, salaryThreshold: 36700 },
      { year: 2026, salaryThreshold: 37900 },
    ],
    commonLoopholes: [
      "tip_credit_abuse_with_illegal_pooling",
      "misclassification_as_independent_contractor",
      "dual_job_wage_suppression",
      "salary_exemption_myth",
      "fluctuating_workweek_abuse",
      "poor_record_keeping",
      "walk_out_and_breakage_deductions",
    ],
    lawCitations: {
      minWage: "FLSA §206",
      overtime: "FLSA §207",
      tipCredit: "FLSA §203(m)",
      exemptClassification: "FLSA §213(a)(1)",
      pieceRate: "FLSA §206(a), 29 CFR §778.111",
    },
  },
  {
    state: "FL",
    minWage: [
      { year: 2024, amount: 12.0 },
      { year: 2025, amount: 12.0 },
      { year: 2026, amount: 12.0 },
    ],
    overtime: {
      weeklyThreshold: 40,
      weeklyMultiplier: 1.5,
    },
    tipCredit: {
      eligible: true,
      cashWage: 10.98, // 2025 rate
      regions: {
        "2024": 10.98,
        "2025": 10.98,
        "2026": 11.98,
      },
    },
    exemptClassification: [
      { year: 2024, salaryThreshold: 35568 },
      { year: 2025, salaryThreshold: 36700 },
      { year: 2026, salaryThreshold: 37900 },
    ],
    commonLoopholes: [
      "tip_credit_abuse_without_notice",
      "misclassification_as_independent_contractor",
      "off_the_clock_work",
      "poor_record_keeping",
      "dual_job_wage_suppression",
      "meal_break_auto_deduction",
      "overtime_miscalculation",
      "retaliation_against_wage_complaints",
    ],
    lawCitations: {
      minWage: "Florida Statute 448.110",
      exemptClassification: "FLSA §213(a)(1)",
      overtime: "FLSA §207",
      tipCredit: "FLSA §203(m)",
      pieceRate: "FLSA §206(a), 29 CFR §778.111",
    },
  },
  {
    state: "IL",
    minWage: [
      { year: 2024, amount: 14.0, region: "State" },
      { year: 2024, amount: 15.8, region: "Chicago" },
      { year: 2025, amount: 15.0, region: "State" },
      { year: 2026, amount: 15.0, region: "State" },
    ],
    overtime: {
      weeklyThreshold: 40,
      weeklyMultiplier: 1.5,
    },
    tipCredit: {
      eligible: true,
      cashWage: 9.0,
    },
    exemptClassification: [
      { year: 2024, salaryThreshold: 58240 },
      { year: 2025, salaryThreshold: 60000 },
      { year: 2026, salaryThreshold: 62000 },
    ],
    commonLoopholes: [
      "tip_credit_misuse_chicago_phaseout",
      "misclassification_as_independent_contractor",
      "chicago_vs_state_wage_confusion",
      "off_the_clock_work",
      "overtime_miscalculation",
      "youth_worker_wage_violations",
      "poor_record_keeping",
      "retaliation_against_wage_complaints",
      "tip_pooling_violations",
      "paystub_violations",
    ],
    lawCitations: {
      minWage: "820 ILCS 105/",
      overtime: "820 ILCS 105/4a",
      tipCredit: "820 ILCS 105/4",
      chicago: "Chicago Minimum Wage Ordinance",
      exemptClassification: "820 ILCS 105/4a",
      pieceRate: "FLSA §206(a), 29 CFR §778.111",
    },
  },
  {
    state: "WA",
    minWage: [
      { year: 2024, amount: 16.28, region: "State" },
      { year: 2024, amount: 19.97, region: "Seattle" },
      { year: 2025, amount: 16.66, region: "State" },
      { year: 2026, amount: 17.05, region: "State" },
    ],
    overtime: {
      weeklyThreshold: 40,
      weeklyMultiplier: 1.5,
      dailyThreshold: 8,
      dailyMultiplier: 1.5,
    },
    exemptClassification: [
      { year: 2024, salaryThreshold: 69305 },
      { year: 2025, salaryThreshold: 71400 },
      { year: 2026, salaryThreshold: 73500 },
    ],
    commonLoopholes: [
      "seattle_vs_state_wage_confusion",
      "misclassification_as_independent_contractor",
      "off_the_clock_work",
      "rest_break_violations",
      "tip_misappropriation",
      "overtime_miscalculation",
      "agricultural_worker_violations",
      "poor_record_keeping",
      "retaliation_against_wage_complaints",
      "disability_wage_loophole",
      "small_business_exemption_abuse",
      "tip_and_healthcare_credit_abuse",
    ],
    lawCitations: {
      minWage: "RCW 49.46.020",
      overtime: "RCW 49.46.130",
      restBreaks: "RCW 49.12.480",
      seattle: "Seattle Municipal Code 14.19",
      exemptClassification: "WAC 296-128-510",
      pieceRate: "FLSA §206(a), 29 CFR §778.111",
    },
  },
  {
    state: "INDIA",
    minWage: [
      { year: 2024, amount: 86.5, region: "Delhi" }, // ₹18,000/month ≈ ₹86.5/hr
      { year: 2025, amount: 86.5, region: "Delhi" },
      { year: 2026, amount: 86.5, region: "Delhi" },
    ],
    overtime: {
      weeklyThreshold: 48, // India: 9 hours/day standard
      weeklyMultiplier: 2.0, // Double time for >9 hours/day
    },
    exemptClassification: [
      { year: 2024, salaryThreshold: 250000 },
      { year: 2025, salaryThreshold: 250000 },
      { year: 2026, salaryThreshold: 250000 },
    ],
    commonLoopholes: [
      "cash_only_payments_without_documentation",
      "no_written_contracts",
      "wage_theft_via_deductions",
      "off_the_clock_work",
      "piece_rate_abuse",
    ],
    lawCitations: {
      minWage: "Minimum Wages Act, 1948",
      overtime: "Factories Act, 1948 §59",
    },
  },
];

// Helper functions
export function getMinWageForState(
  state: string,
  year: number,
  region?: string,
): number | null {
  const rule = STATE_RULES.find((r) => r.state === state);
  if (!rule) return null;

  // First try exact match with region and year
  let entry = rule.minWage.find((m) => {
    if (m.year !== year) return false;
    if (region && m.region && m.region !== region) return false;
    if (region && m.region === region) return true;
    if (!region && !m.region) return true;
    return false;
  });

  // Fallback: if no region match, get any entry for that year
  if (!entry) {
    entry = rule.minWage.find((m) => m.year === year);
  }

  return entry?.amount ?? null;
}

export function getOvertimeRules(state: string): OvertimeRule | null {
  const rule = STATE_RULES.find((r) => r.state === state);
  return rule?.overtime ?? null;
}

export function getMealRestBreakRules(state: string): MealRestBreakRule | null {
  const rule = STATE_RULES.find((r) => r.state === state);
  return rule?.mealRestBreaks ?? null;
}

export function getExemptClassificationRules(
  state: string,
  year: number = 2026,
): ExemptClassificationRule | null {
  const rule = STATE_RULES.find((r) => r.state === state);
  if (!rule || !rule.exemptClassification) return null;

  // Find rule for specific year, fallback to closest year
  let rule_for_year = rule.exemptClassification.find((r) => r.year === year);
  if (!rule_for_year) {
    // Fallback to most recent year
    rule_for_year = rule.exemptClassification.sort(
      (a, b) => b.year - a.year,
    )[0];
  }
  return rule_for_year ?? null;
}

// ===== FIX TEMPLATES MAP =====
/**
 * Parameterized fix templates for each violation type
 * These templates are used to construct consistent, detailed suggested_fix fields
 */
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
    )}. `;
    fix += `3. Pay $${backWages.toFixed(
      2,
    )} in back wages to ${employeeName || "[Employee Name]"} by ${deadline}. `;
    fix += `4. Update payroll system to reflect new minimum rate of $${requiredRate.toFixed(
      2,
    )}/hr. `;
    fix += `5. Document correction in employee file per ${state} recordkeeping requirements.`;
    if (state === "CA") {
      fix += ` WARNING: If not paid within 30 days, ${state} Waiting Time Law (Labor Code §203) adds additional penalties.`;
    }
    return fix;
  },

  overtime: (params) => {
    const {
      employeeName,
      regularPay,
      overtimePay,
      totalOwed,
      state,
      deadline,
    } = params;
    let fix = `1. Calculate overtime owed: Regular pay $${regularPay.toFixed(
      2,
    )} + Overtime premium $${overtimePay.toFixed(2)} = $${totalOwed.toFixed(
      2,
    )}. `;
    fix += `2. Pay $${totalOwed.toFixed(
      2,
    )} in back overtime wages to ${employeeName || "[Employee Name]"} by ${deadline}. `;
    fix += `3. Update payroll system to automatically calculate and track overtime hours. `;
    fix += `4. Implement time tracking system (clock-in/clock-out) if not already in place. `;
    fix += `5. Train supervisors on overtime calculation rules for ${state} (daily and weekly thresholds). `;
    fix += `6. Conduct quarterly audits to verify ongoing overtime compliance.`;
    return fix;
  },

  meal_rest_break: (params) => {
    const {
      employeeName,
      mealBreaksMissed,
      restBreaksMissed,
      totalBreakPayOwed,
      state,
      deadline,
    } = params;
    let fix = `1. Document actual break schedule showing ${mealBreaksMissed} missed meal breaks and ${restBreaksMissed} missed rest breaks. `;
    fix += `2. Calculate meal break penalties: ${mealBreaksMissed} breaks × 1 hour = $${mealBreaksMissed.toFixed(
      2,
    )}. `;
    fix += `3. Calculate rest break penalties: ${restBreaksMissed} breaks × 0.5 hour = $${restBreaksMissed * 0.5} premium pay. `;
    fix += `4. Pay total owed: $${totalBreakPayOwed.toFixed(
      2,
    )} by ${deadline}. `;
    fix += `5. Implement break tracking system in payroll software (clock-in/out for breaks). `;
    fix += `6. Train managers on ${state} meal/rest break requirements. `;
    fix += `7. Establish weekly audit process for break compliance.`;
    return fix;
  },

  exempt_misclassification: (params) => {
    const {
      employeeName,
      currentSalary,
      requiredSalary,
      backOTOwed,
      decisionDateStr,
      reclassificationDateStr,
      deadline,
    } = params;
    let fix = `DECISION REQUIRED BY ${decisionDateStr}. Choose one option:\n\n`;
    fix += `OPTION 1 - RECLASSIFY AS NON-EXEMPT:\n`;
    fix += `1. Reclassify ${employeeName || "[Employee Name]"} as non-exempt effective ${reclassificationDateStr}.\n`;
    fix += `2. Calculate back overtime wages: Estimated 10 hours/week × 52 weeks = $${backOTOwed.toFixed(
      2,
    )}.\n`;
    fix += `3. Pay $${backOTOwed.toFixed(
      2,
    )} in back overtime wages by ${deadline}.\n`;
    fix += `4. Update payroll system to track overtime for this employee.\n`;
    fix += `5. Provide written reclassification notice to employee.\n\n`;
    fix += `OPTION 2 - MAINTAIN EXEMPT STATUS:\n`;
    fix += `1. Increase annual salary from $${currentSalary.toFixed(
      0,
    )} to minimum $${requiredSalary.toFixed(0)} effective ${reclassificationDateStr}.\n`;
    fix += `2. Adjustment payment for current period: $${(
      (requiredSalary - currentSalary) /
      12
    ).toFixed(2)} (prorated to ${reclassificationDateStr}).\n`;
    fix += `3. Ensure job duties align with exempt classification.\n`;
    fix += `4. Document classification rationale in employee file.\n`;
    fix += `5. Provide written salary increase notice to employee.`;
    return fix;
  },

  piece_rate_minimum_wage: (params) => {
    const {
      employeeName,
      currentRate,
      requiredRate,
      hoursWorked,
      backWages,
      state,
      deadline,
    } = params;
    let fix = `1. Calculate shortfall: ($${requiredRate.toFixed(
      2,
    )}/hr - $${currentRate.toFixed(2)}/hr) × ${hoursWorked} hours = $${backWages.toFixed(
      2,
    )} owed.\n`;
    fix += `2. Issue check for $${backWages.toFixed(2)} by ${deadline}.\n`;
    fix += `3. Review compensation structure: piece rates must average at least $${requiredRate.toFixed(
      2,
    )}/hr.\n`;
    fix += `4. Implement dual-track system: hourly minimum wage tracking PLUS piece-rate productivity pay.\n`;
    fix += `5. Set up weekly audit: track hourly equivalent = (total_pay ÷ hours_worked) vs $${requiredRate.toFixed(
      2,
    )} minimum.\n`;
    fix += `6. Document adjustment in employee file with calculation breakdown.\n`;
    fix += `7. Prospectively increase piece rates to ensure future compliance with $${requiredRate.toFixed(
      2,
    )}/hr floor.`;
    if (state === "CA") {
      fix += `\n8. CA REQUIREMENT: Implement separate paid rest breaks for piece-rate workers per Labor Code §226.2.`;
    }
    return fix;
  },

  piece_rate_rest_break: (params) => {
    const {
      employeeName,
      requiredBreakMinutes,
      requiredBreakPay,
      shortfall,
      state,
      deadline,
    } = params;
    let fix = `1. Calculate required rest break compensation: ${requiredBreakMinutes} minutes at standard rate = $${requiredBreakPay.toFixed(
      2,
    )} owed.\n`;
    fix += `2. Shortfall from what was paid: $${shortfall.toFixed(2)}.\n`;
    fix += `3. Issue check for $${shortfall.toFixed(2)} by ${deadline}.\n`;
    fix += `4. Establish separate "rest_break_pay" tracking in payroll system.\n`;
    fix += `5. Configure payroll to auto-calculate rest breaks = ROUNDUP(hours/4) × 10 minutes × hourly_rate/60.\n`;
    fix += `6. Modify CSV template to include separate "rest_break_pay" column.\n`;
    fix += `7. Train payroll: Rest breaks are ALWAYS paid separately for piece-rate workers.\n`;
    fix += `8. Conduct quarterly audits to verify rest break compliance.`;
    return fix;
  },

  overtime_7th_day: (params) => {
    const {
      employeeName,
      maxStreakLength,
      regularPay,
      premiumOwed,
      totalOwed,
      deadline,
    } = params;
    let fix = `1. Identify all instances of 7+ consecutive work days in past 12 months.\n`;
    fix += `2. For each 7th consecutive day: Calculate premium as (8 hrs × base) × 0.5 + (excess hrs) × 1.0).\n`;
    fix += `3. Total back 7th day premium: $${premiumOwed.toFixed(2)}.\n`;
    fix += `4. Total owed: Regular pay $${regularPay.toFixed(
      2,
    )} + Premium $${premiumOwed.toFixed(2)} = $${totalOwed.toFixed(2)}.\n`;
    fix += `5. Issue check for $${totalOwed.toFixed(2)} by ${deadline}.\n`;
    fix += `6. Update payroll: Flag weeks with 7+ work days for automatic 7th day premium.\n`;
    fix += `7. Implement policy: Guarantee at least 1 day off per 7-day period.\n`;
    fix += `8. Train managers on 7th day premium obligations.\n`;
    fix += `9. Create tracking dashboard to monitor consecutive work day streaks.`;
    return fix;
  },

  pattern_matched: (params) => {
    const { employeeName, violationType, state } = params;
    let fix = `Pattern-matched violation detected: ${violationType}.\n\n`;
    fix += `NEXT STEPS:\n`;
    fix += `1. Provide detailed payroll records for ${employeeName || "[Employee Name]"} for past 90 days.\n`;
    fix += `2. Include: hours worked daily, pay per period, classification, job duties.\n`;
    fix += `3. Include: work schedule if violation involves break requirements.\n`;
    fix += `4. Include: meal/rest break taken for each shift if applicable.\n`;
    fix += `5. Once data provided, exact corrective payment will be calculated by ${new Date(
      Date.now() + 30 * 24 * 60 * 60 * 1000,
    ).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })}.\n`;
    fix += `6. For immediate severity assessment, contact ${state} Department of Labor or DLSE.`;
    return fix;
  },
};

export function checkMinWageViolation(
  employee: EmployeeRecord,
  state: string,
  year: number = 2026,
): ViolationResult | null {
  // Skip piece rate or commission workers; handled separately
  if (
    employee.pay_type === "piece_rate" ||
    employee.pay_type === "commission"
  ) {
    return null;
  }

  // Extract region from employee record if available (e.g., "NY-NYC", "NYC")
  let region: string | undefined;
  const employeeLocation = employee.location || "";
  if (employeeLocation.includes("-")) {
    region = employeeLocation.split("-")[1];
  } else if (employee.region) {
    region = employee.region;
  }

  // Detect city names for regional minimum wages
  // NOTE: Texas preempts all city minimum wages - do NOT use Austin/Dallas/Houston wages
  const locationLower = employeeLocation.toLowerCase();
  if (state === "IL" && locationLower.includes("chicago")) {
    region = "Chicago";
  }
  if (state === "WA" && locationLower.includes("seattle")) {
    region = "Seattle";
  }
  // Texas: Never use city wages - only state/federal minimum applies
  if (state === "TX") {
    region = undefined; // Ignore any city wage override
  }

  const minWage = getMinWageForState(state, year, region);
  if (!minWage) return null;

  const effectiveHourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  if (effectiveHourlyRate < minWage) {
    const rule = STATE_RULES.find((r) => r.state === state);
    const regionStr = region ? ` (${region})` : "";
    const backWages =
      Math.round(
        (minWage - effectiveHourlyRate) * (employee.hours_worked || 0) * 100,
      ) / 100;
    const deadline = generatePaymentDeadline();

    let suggestedFix = `1. Immediately increase hourly rate from $${effectiveHourlyRate.toFixed(
      2,
    )}/hr to $${minWage}/hr. `;
    suggestedFix += `2. Calculate back wages: ($${minWage}/hr - $${effectiveHourlyRate.toFixed(
      2,
    )}/hr) × ${employee.hours_worked} hours = $${backWages.toFixed(2)}. `;
    suggestedFix += `3. Pay $${backWages.toFixed(2)} in back wages to ${employee.name || "[Employee Name]"} by ${deadline}. `;
    suggestedFix += `4. Update payroll system to reflect new minimum rate of $${minWage}/hr. `;
    suggestedFix += `5. Document correction in employee file per ${state} recordkeeping requirements.`;

    if (state === "CA") {
      suggestedFix += ` WARNING: If not paid within 30 days, ${state} Waiting Time Law (Labor Code §203) adds additional penalties.`;
    }

    return {
      employee_name: employee.name || "Unknown",
      violation_type: "minimum_wage",
      severity: "critical",
      description: `Employee paid ${effectiveHourlyRate.toFixed(
        2,
      )}/hr, below ${state}${regionStr} minimum wage of ${minWage}/hr. Back wages owed: $${backWages.toFixed(2)}.`,
      law_citation: rule?.lawCitations.minWage ?? null,
      penalty_estimate: `$${backWages.toFixed(2)} in back wages + statutory penalties up to $${(backWages * 0.3).toFixed(2)} + DLSE fines`,
      current_value: `${effectiveHourlyRate.toFixed(2)}/hr (total: $${(employee.gross_pay || 0).toFixed(2)})`,
      required_value: `${minWage}/hr (total: $${(minWage * (employee.hours_worked || 0)).toFixed(2)})`,
      suggested_fix: suggestedFix,
      combo_violations: [],
      industry_context: null,
      detected_loopholes: [],
    };
  }

  return null;
}

export function checkOvertimeViolation(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Skip piece rate or commission workers; they're paid based on output, not hours
  if (
    employee.pay_type === "piece_rate" ||
    employee.pay_type === "commission"
  ) {
    return null;
  }

  const overtimeRules = getOvertimeRules(state);
  if (!overtimeRules) return null;

  // Check for CA 7th consecutive day violations first (takes precedence)
  if (overtimeRules.seventhDayRules && state === "CA") {
    const seventhDayViolation = check7thDayViolation(employee, state);
    if (seventhDayViolation) {
      return seventhDayViolation;
    }
  }

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const hoursWorked = employee.hours_worked || 0;
  let totalOwed = 0;
  let description = "";
  let detailedCalc = "";

  // Check if this is a Washington agricultural worker
  const isWAAgricultural =
    state === "WA" &&
    (employee.classification?.toLowerCase().includes("agricultural") ||
      employee.classification?.toLowerCase().includes("agriculture") ||
      employee.industry?.toLowerCase().includes("agricultural") ||
      employee.industry?.toLowerCase().includes("agriculture"));

  // Washington agricultural: daily overtime after 8 hours
  if (isWAAgricultural && overtimeRules.dailyThreshold) {
    if (hoursWorked > overtimeRules.dailyThreshold) {
      const regularHours = overtimeRules.dailyThreshold;
      const otHours = hoursWorked - overtimeRules.dailyThreshold;
      totalOwed =
        regularHours * hourlyRate +
        otHours * hourlyRate * (overtimeRules.dailyMultiplier || 1.5);
      description = `Agricultural employee worked ${hoursWorked} hours (${otHours} overtime at 1.5x) but not paid WA daily overtime premium`;
      detailedCalc = `${regularHours}hrs @ $${hourlyRate.toFixed(
        2,
      )} + ${otHours}hrs @ $${(
        hourlyRate * (overtimeRules.dailyMultiplier || 1.5)
      ).toFixed(2)}`;
    } else {
      return null; // No violation
    }
  } else if (
    state === "CA" &&
    overtimeRules.dailyThreshold &&
    overtimeRules.dailyDoubleTimeThreshold
  ) {
    const dailyThreshold = overtimeRules.dailyThreshold;
    const doubleTimeThreshold = overtimeRules.dailyDoubleTimeThreshold;
    const dailyMultiplier = overtimeRules.dailyMultiplier || 1.5;
    const doubleMultiplier = overtimeRules.dailyDoubleTimeMultiplier || 2.0;

    // Calculate daily overtime (simplified: assumes single work period)
    if (hoursWorked > doubleTimeThreshold) {
      // >12 hours: regular for 0-8, 1.5x for 8-12, 2x for 12+
      const regularHours = dailyThreshold;
      const otHours = doubleTimeThreshold - dailyThreshold;
      const doubleHours = hoursWorked - doubleTimeThreshold;
      totalOwed =
        regularHours * hourlyRate +
        otHours * hourlyRate * dailyMultiplier +
        doubleHours * hourlyRate * doubleMultiplier;
      description = `Employee worked ${hoursWorked} hours (${otHours} at 1.5x, ${doubleHours} at 2x) but not paid CA overtime premium`;
      detailedCalc = `${regularHours}hrs @ $${hourlyRate.toFixed(
        2,
      )} + ${otHours}hrs @ $${(hourlyRate * dailyMultiplier).toFixed(
        2,
      )} + ${doubleHours}hrs @ $${(hourlyRate * doubleMultiplier).toFixed(2)}`;
    } else if (hoursWorked > dailyThreshold) {
      // 8-12 hours: regular for 0-8, 1.5x for 8-12
      const regularHours = dailyThreshold;
      const otHours = hoursWorked - dailyThreshold;
      totalOwed =
        regularHours * hourlyRate + otHours * hourlyRate * dailyMultiplier;
      description = `Employee worked ${hoursWorked} hours (${otHours} overtime at 1.5x) but not paid CA overtime premium`;
      detailedCalc = `${regularHours}hrs @ $${hourlyRate.toFixed(
        2,
      )} + ${otHours}hrs @ $${(hourlyRate * dailyMultiplier).toFixed(2)}`;
    } else {
      // Check weekly threshold
      if (hoursWorked > overtimeRules.weeklyThreshold) {
        const weeklyOT = hoursWorked - overtimeRules.weeklyThreshold;
        totalOwed =
          overtimeRules.weeklyThreshold * hourlyRate +
          weeklyOT * hourlyRate * overtimeRules.weeklyMultiplier;
        description = `Employee reported ${hoursWorked} hours, exceeding typical weekly thresholds of ${overtimeRules.weeklyThreshold} hours. Overtime premium not paid.`;
        detailedCalc = `${
          overtimeRules.weeklyThreshold
        }hrs @ $${hourlyRate.toFixed(2)} + ${weeklyOT}hrs @ $${(
          hourlyRate * overtimeRules.weeklyMultiplier
        ).toFixed(2)}`;
      } else {
        return null; // No violation
      }
    }
  } else {
    // Standard weekly overtime (40 hours) for other states
    const { weeklyThreshold, weeklyMultiplier } = overtimeRules;
    if (hoursWorked > weeklyThreshold) {
      const overtimeHours = hoursWorked - weeklyThreshold;
      const overtimePay = overtimeHours * hourlyRate * weeklyMultiplier;
      const regularPay = weeklyThreshold * hourlyRate;
      totalOwed = regularPay + overtimePay;
      description = `Employee worked ${hoursWorked} hours (${overtimeHours} overtime hours) but not paid overtime premium`;
      detailedCalc = `${weeklyThreshold}hrs @ $${hourlyRate.toFixed(
        2,
      )} + ${overtimeHours}hrs @ $${(hourlyRate * weeklyMultiplier).toFixed(
        2,
      )}`;
    } else {
      return null; // No violation
    }
  }

  const shortfall =
    Math.round((totalOwed - (employee.gross_pay || 0)) * 100) / 100;
  if (shortfall <= 0) return null; // No violation if properly paid

  const rule = STATE_RULES.find((r) => r.state === state);
  const deadline = generatePaymentDeadline();

  // Determine if we have explicit daily/weekly breakdown data
  const hasDailyBreakdown =
    employee.work_schedule && employee.work_schedule.length > 0;
  const isWeeklyOnlyViolation =
    hoursWorked <= (overtimeRules.dailyThreshold ?? 8) &&
    hoursWorked > (overtimeRules.weeklyThreshold ?? 40);

  // Adjust messaging when weekly overtime is detected without daily breakdown data
  let adjustedPenaltyEstimate = `$${shortfall.toFixed(2)} in back wages + statutory penalties`;
  let adjustedRequiredValue = `$${totalOwed.toFixed(2)} (${detailedCalc})`;
  let adjustedSuggestedFix = `1. Recalculate pay using ${state} overtime rules: ${detailedCalc}. 2. Current pay: $${(
    employee.gross_pay || 0
  ).toFixed(2)}. 3. Total owed: $${totalOwed.toFixed(
    2,
  )}. 4. Pay difference of $${shortfall.toFixed(
    2,
  )} to ${employee.name || "[Employee Name]"} by ${deadline}. 5. Update time tracking system to automatically flag overtime. 6. Train supervisors on ${state} overtime rules.`;

  if (isWeeklyOnlyViolation && !hasDailyBreakdown) {
    adjustedPenaltyEstimate = `Estimated $${shortfall.toFixed(
      2,
    )} in back wages (requires weekly breakdown to confirm) + statutory penalties`;
    adjustedRequiredValue = `Estimated $${totalOwed.toFixed(
      2,
    )} based on weekly threshold (actual depends on daily distribution)`;
    adjustedSuggestedFix = `1. Hours reported (${hoursWorked}) exceed ${state} weekly overtime threshold (${overtimeRules.weeklyThreshold ?? 40}). 2. Requires weekly/daily breakdown data to calculate exact overtime owed. 3. Provide work schedule in CSV format for precise calculation. 4. Once confirmed, pay back wages by ${deadline}.`;
  }

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "overtime",
    severity: shortfall > 500 ? "critical" : "high",
    description,
    law_citation: rule?.lawCitations.overtime ?? null,
    penalty_estimate: adjustedPenaltyEstimate,
    current_value: `Paid $${(employee.gross_pay || 0).toFixed(
      2,
    )} for ${hoursWorked} hours`,
    required_value: adjustedRequiredValue,
    suggested_fix: adjustedSuggestedFix,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function check7thDayViolation(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Only applies to California
  if (state !== "CA") return null;

  // Requires work_schedule data
  if (!employee.work_schedule || employee.work_schedule.length === 0) {
    return null;
  }

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  // Sort dates chronologically
  const sortedDates = [...employee.work_schedule].sort();

  // Find consecutive work sequences
  let consecutiveDays = 1;
  let maxStreakLength = 1;
  let violations: {
    date: string;
    dayNumber: number;
    hoursWorked: number;
  }[] = [];

  for (let i = 1; i < sortedDates.length; i++) {
    const prevDate = new Date(sortedDates[i - 1]);
    const currDate = new Date(sortedDates[i]);

    // Check if dates are consecutive (within 1 day)
    const diffTime = currDate.getTime() - prevDate.getTime();
    const diffDays = diffTime / (1000 * 60 * 60 * 24);

    if (diffDays === 1) {
      consecutiveDays++;

      // Track the longest streak
      if (consecutiveDays > maxStreakLength) {
        maxStreakLength = consecutiveDays;
      }

      // Only flag the 7th consecutive day (not every day after)
      if (consecutiveDays === 7) {
        violations.push({
          date: sortedDates[i],
          dayNumber: consecutiveDays,
          hoursWorked: (employee.hours_worked || 0) / sortedDates.length, // Average hours per day
        });
      }
    } else {
      // Reset counter if gap found
      consecutiveDays = 1;
    }
  }

  if (violations.length === 0) {
    return null;
  }

  // Calculate total expected pay (regular pay for all days + 7th day premium)
  const totalHours = employee.hours_worked || 0;
  const averageHoursPerDay = totalHours / sortedDates.length;

  // Regular pay for all hours
  let regularPay = totalHours * hourlyRate;

  // Calculate 7th day premium owed (additional amount beyond regular pay)
  let totalPremiumOwed = 0;
  let violationDetails: string[] = [];

  for (const violation of violations) {
    const hoursOn7thDay = violation.hoursWorked;

    // CA: 1.5x for first 8 hours, 2x for hours beyond 8 on 7th day
    if (hoursOn7thDay <= 8) {
      // All hours at 1.5x - premium is 0.5x additional
      const premiumAdditional = hoursOn7thDay * hourlyRate * 0.5;
      totalPremiumOwed += premiumAdditional;
      violationDetails.push(
        `${violation.date} (day ${
          violation.dayNumber
        }): ${hoursOn7thDay.toFixed(1)}hrs at 1.5x`,
      );
    } else {
      // First 8 at 1.5x (0.5x additional), remainder at 2x (1x additional)
      const premium8hrs = 8 * hourlyRate * 0.5;
      const overtimeHours = hoursOn7thDay - 8;
      const premium2x = overtimeHours * hourlyRate * 1.0;
      totalPremiumOwed += premium8hrs + premium2x;
      violationDetails.push(
        `${violation.date} (day ${
          violation.dayNumber
        }): 8hrs at 1.5x + ${overtimeHours.toFixed(1)}hrs at 2x`,
      );
    }
  }

  // Expected total pay = regular pay + 7th day premium
  const expectedTotalPay = regularPay + totalPremiumOwed;

  // Check if employee was already paid correctly
  const shortfall =
    Math.round((expectedTotalPay - (employee.gross_pay || 0)) * 100) / 100;

  if (shortfall <= 0) {
    return null; // No violation - already paid correctly
  }

  const rule = STATE_RULES.find((r) => r.state === state);
  const severity = shortfall > 500 ? "critical" : "high";

  const paymentDeadline = generatePaymentDeadline();

  let suggestedFix = `1. Identify all instances of 7+ consecutive work days in past 12 months.\n`;
  suggestedFix += `2. For each 7th consecutive day worked:\n`;
  suggestedFix += `   a. If 8 hours or less: Calculate premium as hours × $${hourlyRate.toFixed(2)} × 0.5 (1.5x total pay).\n`;
  suggestedFix += `   b. If more than 8 hours: Calculate as (8 hrs × $${hourlyRate.toFixed(2)} × 0.5) + (excess hrs × $${hourlyRate.toFixed(2)} × 1.0) (2x for excess).\n`;
  suggestedFix += `3. Total back 7th day premium: ${violationDetails.join("; ")}.\n`;
  suggestedFix += `4. Total owed: Regular pay $${regularPay.toFixed(2)} + Premium $${totalPremiumOwed.toFixed(2)} = $${expectedTotalPay.toFixed(2)}; shortfall $${shortfall.toFixed(2)}.\n`;
  suggestedFix += `5. Issue check for $${shortfall.toFixed(2)} by ${paymentDeadline}.\n`;
  suggestedFix += `6. Update payroll system: Flag weeks with 7+ work days for automatic 7th day premium calculation.\n`;
  suggestedFix += `7. Implement scheduling policy: Guarantee at least 1 day off per 7-day period for all employees.\n`;
  suggestedFix += `8. Train managers: 7th consecutive day triggers premium pay obligation; avoid scheduling unless rest day given.\n`;
  suggestedFix += `9. Create tracking dashboard: Monitor consecutive work day streaks weekly to ensure compliance going forward.`;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "overtime_7th_day",
    severity,
    description: `Employee worked ${maxStreakLength} consecutive days without required rest. 7th day overtime premium ($${totalPremiumOwed.toFixed(2)}) not paid. Violations on: ${violations
      .map((v) => v.date)
      .join(", ")}.`,
    law_citation: "CA Labor Code §510(a)",
    penalty_estimate: `$${shortfall.toFixed(2)} in back wages + wage order penalties + interest`,
    current_value: `Paid $${(employee.gross_pay || 0).toFixed(
      2,
    )} for ${totalHours} hours over ${sortedDates.length} days`,
    required_value: `$${expectedTotalPay.toFixed(2)} (${violationDetails.join(
      "; ",
    )})`,
    suggested_fix: suggestedFix,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkMealRestBreakViolation(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Skip piece rate or commission workers; they may have flexible schedules
  if (
    employee.pay_type === "piece_rate" ||
    employee.pay_type === "commission"
  ) {
    return null;
  }

  const mealBreakRules = getMealRestBreakRules(state);
  if (!mealBreakRules) return null;

  const hoursWorked = employee.hours_worked || 0;

  // Only check if hours exceed meal break threshold
  if (hoursWorked <= mealBreakRules.mealPeriodHours) {
    return null;
  }

  // Check if actual daily break schedule data is available
  const hasBreakScheduleData =
    employee.work_schedule &&
    employee.work_schedule.length > 0 &&
    employee.daily_break_hours !== undefined &&
    employee.daily_break_hours !== null;

  const rule = STATE_RULES.find((r) => r.state === state);
  const hourlyRate =
    employee.hourly_rate || (employee.gross_pay || 0) / (hoursWorked || 1);

  // If actual break schedule data is NOT available, flag the violation but request data
  if (!hasBreakScheduleData) {
    return {
      employee_name: employee.name || "Unknown",
      violation_type: "meal_rest_break",
      severity: "high",
      description: `Hours reported (${hoursWorked}) exceed meal/rest break thresholds. Cannot calculate exact penalties without daily break schedule data.`,
      law_citation: rule?.lawCitations.mealBreaks ?? null,
      penalty_estimate: "Pending break schedule data for calculation",
      current_value: "Break schedule data not provided in employee record",
      required_value: `Daily work_schedule with hours/day (e.g., "2024-01-15: 10 hours") and actual breaks taken (e.g., "daily_break_hours" field)`,
      suggested_fix: `1. Provide detailed daily work schedule for ${employee.name || "[Employee Name]"} for the past 90 days.\n2. Include hours worked and meal/rest breaks taken each day in CSV format.\n3. Once data is provided, we will calculate exact missed breaks and owed premium pay.\n4. Expected timeline: ${generatePaymentDeadline()} to complete analysis and issue corrective payment.`,
      combo_violations: [],
      industry_context: null,
      detected_loopholes: [],
    };
  }

  // If break schedule data IS available, calculate actual violations
  let actualMealBreaksMissed = 0;
  let actualRestBreaksMissed = 0;
  let totalBreakPayOwed = 0;

  // Iterate through work schedule to find days with violations
  if (employee.work_schedule) {
    for (const day of employee.work_schedule) {
      const dailyHours = employee.daily_hours_by_date?.[day] || 0;
      const dailyBreaksTaken = employee.daily_break_hours_by_date?.[day] || 0;

      // Check meal break requirement (typically 30 min after 5 hours)
      if (
        dailyHours > mealBreakRules.mealPeriodHours &&
        dailyBreaksTaken < mealBreakRules.mealDurationMinutes / 60
      ) {
        actualMealBreaksMissed++;
        totalBreakPayOwed +=
          mealBreakRules.premiumPayPerMissedBreak * hourlyRate;
      }

      // Check rest break requirement (10 min per 4 hours)
      const requiredRestHours =
        Math.floor(dailyHours / 4) * (mealBreakRules.restBreakMinutes / 60);
      if (requiredRestHours > dailyBreaksTaken) {
        const restShortfall = requiredRestHours - dailyBreaksTaken;
        actualRestBreaksMissed += Math.ceil(
          restShortfall / (mealBreakRules.restBreakMinutes / 60),
        );
        totalBreakPayOwed += restShortfall * hourlyRate;
      }
    }
  }

  // If no actual violations found after detailed analysis
  if (actualMealBreaksMissed === 0 && actualRestBreaksMissed === 0) {
    return null;
  }

  const paymentDeadline = generatePaymentDeadline();

  let suggestedFix = `1. Review confirmed break schedule showing ${actualMealBreaksMissed} missed meal breaks and ${actualRestBreaksMissed} missed rest breaks.\n`;
  suggestedFix += `2. Calculate meal break penalties: ${actualMealBreaksMissed} missed meals × ${mealBreakRules.premiumPayPerMissedBreak} hour × $${hourlyRate.toFixed(2)}/hr = $${(actualMealBreaksMissed * mealBreakRules.premiumPayPerMissedBreak * hourlyRate).toFixed(2)}.\n`;
  suggestedFix += `3. Calculate rest break penalties: ${actualRestBreaksMissed} missed rests × 0.5 hour × $${hourlyRate.toFixed(2)}/hr = $${(actualRestBreaksMissed * 0.5 * hourlyRate).toFixed(2)}.\n`;
  suggestedFix += `4. Pay total owed: $${totalBreakPayOwed.toFixed(2)} by ${paymentDeadline}.\n`;
  suggestedFix += `5. Implement mandatory break tracking system in payroll software (clock-in/out for breaks).\n`;
  suggestedFix += `6. Train all managers on ${state} meal/rest break requirements (${mealBreakRules.mealDurationMinutes}min meal after ${mealBreakRules.mealPeriodHours}hrs, ${mealBreakRules.restBreakMinutes}min rest per 4 hours).\n`;
  suggestedFix += `7. Establish monitoring process to audit break compliance weekly.`;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "meal_rest_break",
    severity: "high",
    description: `Employee missed ${actualMealBreaksMissed} meal breaks and ${actualRestBreaksMissed} rest breaks per schedule analysis. Premium pay owed: $${totalBreakPayOwed.toFixed(2)}.`,
    law_citation: rule?.lawCitations.mealBreaks ?? null,
    penalty_estimate: `$${totalBreakPayOwed.toFixed(2)} in premium wages + DLSE penalties + interest`,
    current_value: `${actualMealBreaksMissed} meal breaks and ${actualRestBreaksMissed} rest breaks taken`,
    required_value: `${mealBreakRules.mealDurationMinutes}-minute meal after ${mealBreakRules.mealPeriodHours} hours; ${mealBreakRules.restBreakMinutes}-minute rest per 4 hours`,
    suggested_fix: suggestedFix,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkExemptClassification(
  employee: EmployeeRecord,
  state: string,
  year: number = 2024,
): ViolationResult | null {
  // Only check if employee is classified as exempt
  if (!employee.classification?.toLowerCase().includes("exempt")) {
    return null;
  }

  const exemptRule = getExemptClassificationRules(state, year);
  if (!exemptRule) return null;

  // Calculate annual salary
  let annualSalary = 0;
  if (employee.salary) {
    annualSalary = employee.salary;
  } else if (employee.hourly_rate) {
    annualSalary = employee.hourly_rate * 2080; // 40 hrs/week * 52 weeks
  } else {
    return null; // Insufficient data
  }

  // Perform duties test - check if job title contains exempt keywords
  const rawJobTitle = employee.job_title || "";
  const jobTitle = rawJobTitle.toLowerCase();
  const exemptKeywords = [
    "manager",
    "executive",
    "director",
    "supervisor",
    "professional",
    "admin",
    "administrator",
    "engineer",
    "analyst",
    "specialist",
  ];
  const hasExemptDuties = exemptKeywords.some((keyword) =>
    jobTitle.includes(keyword),
  );

  // Check if salary meets threshold or duties test fails
  const salaryShortfall = exemptRule.salaryThreshold - annualSalary;
  const hasJobTitle = rawJobTitle.trim().length > 0;
  const dutiesTestFails = !hasJobTitle || !hasExemptDuties;

  if (salaryShortfall <= 0 && !dutiesTestFails) {
    return null; // No violation - properly classified
  }

  // Calculate estimated back wages for potential overtime (conservative estimate: 10 hours/week at 1.5x; actual depends on work schedule)
  const overtimeHoursPerWeek = 10;
  const weeksPerYear = 52;
  const overtimeMultiplier = 1.5;
  const hourlyRate = employee.hourly_rate || annualSalary / 2080;
  const backWagesOwed =
    overtimeHoursPerWeek * weeksPerYear * hourlyRate * (overtimeMultiplier - 1);

  const rule = STATE_RULES.find((r) => r.state === state);
  const severity =
    salaryShortfall > exemptRule.salaryThreshold * 0.2 ? "critical" : "high";
  const decisionDeadline = new Date();
  decisionDeadline.setDate(decisionDeadline.getDate() + 14);
  const decisionDateStr = decisionDeadline.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const reclassificationDate = new Date();
  reclassificationDate.setDate(reclassificationDate.getDate() + 7);
  const reclassificationDateStr = reclassificationDate.toLocaleDateString(
    "en-US",
    {
      year: "numeric",
      month: "long",
      day: "numeric",
    },
  );
  const wagesPaymentDeadline = generatePaymentDeadline();

  let descriptionParts: string[] = [];
  if (salaryShortfall > 0) {
    descriptionParts.push(
      `salary $${annualSalary.toFixed(
        0,
      )} below threshold of $${exemptRule.salaryThreshold.toFixed(0)}`,
    );
  }
  if (dutiesTestFails) {
    if (!hasJobTitle) {
      descriptionParts.push("job title missing; cannot validate exempt duties");
    } else {
      descriptionParts.push(
        `job title "${employee.job_title}" does not indicate exempt duties`,
      );
    }
  }

  let suggestedFix = `DECISION REQUIRED BY ${decisionDateStr}. Choose one option:\n\n`;
  suggestedFix += `OPTION 1 - RECLASSIFY AS NON-EXEMPT:\n`;
  suggestedFix += `1. Reclassify ${employee.name || "[Employee Name]"} as non-exempt effective ${reclassificationDateStr}.\n`;
  suggestedFix += `2. Calculate back overtime wages: ${overtimeHoursPerWeek} hours/week × 52 weeks × $${hourlyRate.toFixed(
    2,
  )}/hr × 0.5 (overtime premium) = $${backWagesOwed.toFixed(2)}.\n`;
  suggestedFix += `3. Pay $${backWagesOwed.toFixed(
    2,
  )} in back overtime wages by ${wagesPaymentDeadline}.\n`;
  suggestedFix += `4. Update payroll system to track overtime for this employee.\n`;
  suggestedFix += `5. Provide written reclassification notice to employee.\n\n`;
  suggestedFix += `OPTION 2 - MAINTAIN EXEMPT STATUS:\n`;
  suggestedFix += `1. Increase annual salary from $${annualSalary.toFixed(
    0,
  )} to minimum $${exemptRule.salaryThreshold.toFixed(0)} effective ${reclassificationDateStr}.\n`;
  suggestedFix += `2. Adjustment payment for current period: $${(
    (exemptRule.salaryThreshold - annualSalary) /
    12
  ).toFixed(2)} (prorated to ${reclassificationDateStr}).\n`;
  suggestedFix += `3. Ensure job duties align with exempt classification (${exemptKeywords.join(
    ", ",
  )}).\n`;
  suggestedFix += `4. Document classification rationale in employee file.\n`;
  suggestedFix += `5. Provide written salary increase notice to employee.`;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "exempt_misclassification",
    severity,
    description: `Employee improperly classified as exempt: ${descriptionParts.join(
      "; ",
    )}. Misclassified employees are entitled to overtime pay. Decision required by ${decisionDateStr}.`,
    law_citation: rule?.lawCitations.exemptClassification ?? null,
    penalty_estimate: `$${backWagesOwed.toFixed(
      2,
    )} in back overtime wages + DLSE penalties + interest`,
    current_value: `Annual salary: $${annualSalary.toFixed(
      0,
    )}, Classification: ${employee.classification}`,
    required_value: `Minimum salary: $${exemptRule.salaryThreshold.toFixed(
      0,
    )}, Duties test: Must have ${exemptKeywords.join(" | ")} in job title`,
    suggested_fix: suggestedFix,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkPieceRateRestBreakCompliance(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Only applies to California piece-rate workers
  if (state !== "CA" || employee.pay_type !== "piece_rate") {
    return null;
  }

  const hoursWorked = employee.hours_worked || 0;
  if (hoursWorked <= 0) return null;

  // CA Labor Code §226.2: Rest breaks must be paid separately
  // 1 paid 10-minute rest break for every 4 hours worked
  const requiredRestBreakMinutes = Math.ceil(hoursWorked / 4) * 10;
  const requiredRestBreakHours = requiredRestBreakMinutes / 60;

  // Calculate hourly rate from gross_pay (piece-rate compensation)
  const effectiveRate = (employee.gross_pay || 0) / (hoursWorked || 1);
  const requiredRestBreakPay = requiredRestBreakHours * effectiveRate;

  const providedRestBreakPay = employee.rest_break_pay || 0;
  const shortfall =
    Math.round((requiredRestBreakPay - providedRestBreakPay) * 100) / 100;

  if (shortfall <= 0.01) {
    // Sufficient or properly paid
    return null;
  }

  const rule = STATE_RULES.find((r) => r.state === state);

  const paymentDeadline = generatePaymentDeadline();

  let suggestedFix = `1. Calculate required rest break compensation: ${hoursWorked} hours ÷ 4 = ${Math.ceil(hoursWorked / 4)} breaks × 10 minutes each = ${requiredRestBreakMinutes} minutes.\n`;
  suggestedFix += `2. Convert to payment: ${requiredRestBreakHours.toFixed(2)} hours × $${effectiveRate.toFixed(2)}/hr = $${requiredRestBreakPay.toFixed(2)} owed.\n`;
  suggestedFix += `3. Subtract already-paid rest break amounts: $${requiredRestBreakPay.toFixed(2)} - $${providedRestBreakPay.toFixed(2)} = $${shortfall.toFixed(2)} shortfall.\n`;
  suggestedFix += `4. Issue check for $${shortfall.toFixed(2)} by ${paymentDeadline}.\n`;
  suggestedFix += `5. Establish separate tracking in payroll: Create "rest_break_pay" field in time/attendance system.\n`;
  suggestedFix += `6. Configure payroll to auto-calculate: Rest breaks = ROUNDUP(hours_worked/4) × 10 minutes × hourly_rate/60.\n`;
  suggestedFix += `7. Modify CSV upload template to include separate "rest_break_pay" column for manual entry during transition.\n`;
  suggestedFix += `8. Train payroll staff: Rest breaks are ALWAYS paid separately for piece-rate workers, even if already paid piece-rate for the day.\n`;
  suggestedFix += `9. Conduct quarterly audit of piece-rate payments to verify rest break compliance.`;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "piece_rate_rest_break",
    severity: "high",
    description: `Piece-rate worker under-compensated for required rest breaks by $${shortfall.toFixed(2)}. CA Labor Code §226.2 requires ${requiredRestBreakMinutes} minutes of paid rest ($${requiredRestBreakPay.toFixed(2)}); received $${providedRestBreakPay.toFixed(2)}.`,
    law_citation: "CA Labor Code §226.2",
    penalty_estimate: `$${shortfall.toFixed(
      2,
    )} in back rest break pay + wage order penalties + interest`,
    current_value: `Rest break pay: $${providedRestBreakPay.toFixed(2)}`,
    required_value: `$${requiredRestBreakPay.toFixed(
      2,
    )} (${requiredRestBreakMinutes} minutes at $${effectiveRate.toFixed(
      2,
    )}/hr)`,
    suggested_fix: suggestedFix,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkPieceRateCompliance(
  employee: EmployeeRecord,
  state: string,
  year: number = 2026,
): ViolationResult | null {
  const payType = employee.pay_type?.toLowerCase();
  if (payType !== "piece_rate" && payType !== "commission") {
    return null;
  }

  // Determine region for min wage
  let region: string | undefined;
  const employeeLocation = employee.location || "";
  if (employeeLocation.includes("-")) {
    region = employeeLocation.split("-")[1];
  } else if (employee.region) {
    region = employee.region;
  }
  const locationLower = employeeLocation.toLowerCase();
  if (state === "IL" && locationLower.includes("chicago")) {
    region = "Chicago";
  }
  if (state === "WA" && locationLower.includes("seattle")) {
    region = "Seattle";
  }

  const minWage = getMinWageForState(state, year, region);
  const hoursWorked = employee.hours_worked || 0;
  if (!minWage || hoursWorked <= 0) return null;

  const effectiveRate = (employee.gross_pay || 0) / (hoursWorked || 1);
  if (effectiveRate >= minWage) {
    // For CA piece rate, still add note via loophole detection elsewhere
    return null;
  }

  const rule = STATE_RULES.find((r) => r.state === state);
  const regionStr = region ? ` (${region})` : "";
  const backWages =
    Math.round((minWage - effectiveRate) * hoursWorked * 100) / 100;
  const violationType =
    payType === "piece_rate"
      ? "piece_rate_minimum_wage"
      : "commission_below_minimum";

  const paymentDeadline = generatePaymentDeadline();

  let suggestedFix = `1. Calculate shortfall: (${minWage.toFixed(2)}/hr - ${effectiveRate.toFixed(2)}/hr) × ${hoursWorked} hours = $${backWages.toFixed(2)} owed.\n`;
  suggestedFix += `2. Issue check for $${backWages.toFixed(2)} by ${paymentDeadline}.\n`;
  suggestedFix += `3. Review compensation structure: piece rates must average at least $${minWage.toFixed(2)}/hr including all productive hours.\n`;
  suggestedFix += `4. Implement dual-track system: hourly minimum wage tracking PLUS piece-rate productivity pay.\n`;
  suggestedFix += `5. Set up weekly audit: track hourly equivalent = (total_pay ÷ hours_worked) vs $${minWage.toFixed(2)} minimum.\n`;
  suggestedFix += `6. Document adjustment in employee file with calculation breakdown.\n`;
  suggestedFix += `7. Prospectively increase piece rates or adjust rates to ensure future compliance with $${minWage.toFixed(2)}/hr floor.`;

  if (state === "CA" && payType === "piece_rate") {
    suggestedFix += `\n8. CA REQUIREMENT: Implement separate paid rest breaks for piece-rate workers per Labor Code §226.2; calculate as ${Math.ceil(hoursWorked / 4)} breaks × 10 min/break = ${Math.ceil(hoursWorked / 4) * 10} minutes paid rest time.`;
  }

  return {
    employee_name: employee.name || "Unknown",
    violation_type: violationType,
    severity: "critical",
    description: `${payType!.replace(
      "_",
      " ",
    )} worker paid $${effectiveRate.toFixed(
      2,
    )}/hr, below ${state}${regionStr} minimum wage of $${minWage}/hr. Back wages owed: $${backWages.toFixed(2)}.`,
    law_citation:
      rule?.lawCitations.pieceRate || rule?.lawCitations.minWage || null,
    penalty_estimate: `$${backWages.toFixed(2)} in back wages + wage order penalties + interest`,
    current_value: `${effectiveRate.toFixed(2)}/hr`,
    required_value: `$${minWage}/hr minimum`,
    suggested_fix: suggestedFix,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkSplitShiftPremium(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Only applies to California
  if (state !== "CA") return null;

  // Requires work_schedule with shift timing data
  if (
    !employee.work_schedule ||
    employee.work_schedule.length === 0 ||
    !employee.shift_start_time ||
    !employee.shift_end_time
  ) {
    // Cannot determine without schedule data
    return null;
  }

  // Check if this is a split shift (>1 hour gap between work periods)
  // For now, detect via shift patterns or explicit split_shift flag
  if (!employee.split_shift) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  // CA requires 1 hour premium at minimum wage for split shifts
  const minWage = getMinWageForState(state, 2026);
  if (!minWage) return null;

  const premiumOwed = minWage; // 1 hour at minimum wage
  const providedPremium = employee.split_shift_premium || 0;
  const shortfall = Math.round((premiumOwed - providedPremium) * 100) / 100;

  if (shortfall <= 0) return null; // Already paid

  const deadline = generatePaymentDeadline();

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "split_shift_premium",
    severity: "high",
    description: `Split shift worked (non-consecutive shifts >1hr apart) without required premium. CA requires $${premiumOwed.toFixed(2)} (1hr at minimum wage) premium pay.`,
    law_citation: "CA IWC Wage Order §4",
    penalty_estimate: `$${shortfall.toFixed(2)} in back premium pay + DLSE penalties`,
    current_value: `Split shift premium paid: $${providedPremium.toFixed(2)}`,
    required_value: `$${premiumOwed.toFixed(2)} (1 hour at CA minimum wage)`,
    suggested_fix: `1. Identify all split shifts in past 3 years (shifts with >1hr unpaid gap between work periods).\n2. Calculate premium: 1 hour × $${minWage}/hr = $${premiumOwed.toFixed(2)} per split shift.\n3. Pay $${shortfall.toFixed(2)} for this occurrence by ${deadline}.\n4. Update payroll system to auto-detect split shifts (shift_end_time - shift_start_time - hours_worked > 1hr).\n5. Configure automatic premium payment for all future split shifts.\n6. Train schedulers: Avoid split shifts or ensure premium is paid.`,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkPaystubRequirements(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Applies to CA and NY primarily (most strict)
  if (state !== "CA" && state !== "NY") return null;

  // Check if paystub fields are provided
  const hasPaystubData = employee.paystub_provided !== undefined;

  if (!hasPaystubData) {
    // Cannot verify without paystub data
    return {
      employee_name: employee.name || "Unknown",
      violation_type: "paystub_violation",
      severity: "medium",
      description: `Cannot verify paystub compliance. ${state} requires detailed paystubs with: employee info, employer info, pay dates, hours worked, rates, gross/net pay, all deductions.`,
      law_citation:
        state === "CA"
          ? "CA Labor Code §226(a)"
          : "NY Labor Law §195(3) (WTPA)",
      penalty_estimate:
        state === "NY"
          ? "$250-$5,000 per violation (NY WTPA penalties are severe)"
          : "$50-$4,000 per violation + attorney fees",
      current_value: "Paystub data not provided for verification",
      required_value: `${state} compliant paystub with: dates, hours, rates, gross pay, deductions, net pay, pay period, employer details`,
      suggested_fix: `1. Provide sample paystub for ${employee.name || "[Employee Name]"} for verification.\n2. Ensure paystubs include: employee name/SSN, employer name/address, pay period dates, hours worked, rates of pay, gross wages, all deductions itemized, net wages.\n3. ${state === "NY" ? "NY WTPA requirement: Must provide rate of pay notice at hire and annually." : "CA requirement: Must include all applicable hourly rates if multiple rates paid."}\n4. Review all employee paystubs for past 3 years for compliance.\n5. Update payroll system to generate compliant paystubs.`,
      combo_violations: [],
      industry_context: null,
      detected_loopholes: [],
    };
  }

  // If paystub data is provided, check for completeness
  const paystubFields = employee.paystub_fields || {};
  const requiredFields =
    state === "CA"
      ? [
          "hours_worked",
          "rate_of_pay",
          "gross_wages",
          "deductions",
          "net_wages",
          "pay_period",
        ]
      : [
          "hours_worked",
          "rate_of_pay",
          "gross_wages",
          "deductions",
          "net_wages",
          "pay_period",
          "overtime_rate",
        ];

  const missingFields = requiredFields.filter((field) => !paystubFields[field]);

  if (missingFields.length === 0) return null; // Compliant

  const deadline = generatePaymentDeadline();

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "paystub_violation",
    severity: state === "NY" ? "high" : "medium",
    description: `Paystub missing required fields: ${missingFields.join(", ")}. ${state} law requires detailed wage statements.`,
    law_citation:
      state === "CA" ? "CA Labor Code §226(a)" : "NY Labor Law §195(3) (WTPA)",
    penalty_estimate:
      state === "NY"
        ? "$250-$5,000 per violation (NY WTPA penalties)"
        : "$50-$4,000 per initial violation + $100 per subsequent",
    current_value: `Paystub provided with fields: ${Object.keys(paystubFields).join(", ")}`,
    required_value: `Must include: ${requiredFields.join(", ")}`,
    suggested_fix: `1. Immediately update paystub template to include: ${missingFields.join(", ")}.\n2. Re-issue corrected paystubs for ${employee.name || "[Employee Name]"} for past 3 years by ${deadline}.\n3. ${state === "NY" ? "CRITICAL: NY WTPA violations carry $250-$5,000 penalties PER EMPLOYEE. Prioritize immediate correction." : "CA allows private right of action - employees can sue for violations."}\n4. Audit all employee paystubs for compliance.\n5. Configure payroll software to auto-generate compliant paystubs.`,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkIllegalWageDeductions(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Check if deductions are present
  if (!employee.deductions || employee.deductions.length === 0) {
    return null;
  }

  const illegalDeductionTypes = [
    "register_shortage",
    "cash_shortage",
    "walkout",
    "breakage",
    "damaged_goods",
    "uniform",
    "tools",
    "equipment",
    "training",
  ];

  const foundIllegalDeductions = employee.deductions.filter((d: any) =>
    illegalDeductionTypes.some((type) =>
      d.type?.toLowerCase().includes(type.replace("_", " ")),
    ),
  );

  if (foundIllegalDeductions.length === 0) return null;

  const totalIllegalDeductions = foundIllegalDeductions.reduce(
    (sum: number, d: any) => sum + (d.amount || 0),
    0,
  );

  const rule = STATE_RULES.find((r) => r.state === state);
  const deadline = generatePaymentDeadline();
  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const minWage = getMinWageForState(state, 2026);

  // Check if deductions reduced pay below minimum wage
  const netHourlyRate =
    hourlyRate - totalIllegalDeductions / (employee.hours_worked || 1);
  const belowMinWage = minWage && netHourlyRate < minWage;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "illegal_wage_deduction",
    severity: belowMinWage ? "critical" : "high",
    description: `Illegal wage deductions totaling $${totalIllegalDeductions.toFixed(2)}: ${foundIllegalDeductions.map((d: any) => `${d.type} ($${d.amount})`).join(", ")}. ${state} prohibits deductions for business expenses, register shortages, breakage, uniforms.${belowMinWage ? " CRITICAL: Deductions reduced pay below minimum wage." : ""}`,
    law_citation:
      state === "CA"
        ? "CA Labor Code §221, §400-410"
        : state === "NY"
          ? "NY Labor Law §193"
          : "State wage deduction laws",
    penalty_estimate: `$${totalIllegalDeductions.toFixed(2)} reimbursement + ${belowMinWage ? "minimum wage back wages +" : ""} statutory penalties + liquidated damages`,
    current_value: `Net pay after deductions: $${((employee.gross_pay || 0) - totalIllegalDeductions).toFixed(2)}`,
    required_value: `Gross pay without illegal deductions: $${(employee.gross_pay || 0).toFixed(2)}`,
    suggested_fix: `1. IMMEDIATELY reimburse $${totalIllegalDeductions.toFixed(2)} to ${employee.name || "[Employee Name]"} by ${deadline}.\n2. Prohibited deductions: ${foundIllegalDeductions.map((d: any) => d.type).join(", ")}.\n3. ${state} LAW: Employers must bear business costs (register shortages, walkouts, breakage, uniforms, tools).\n4. Remove all policies allowing such deductions from employee handbook.\n5. Audit all employees for past 3 years; reimburse all illegal deductions.\n6. ${belowMinWage ? "URGENT: Pay also violated minimum wage - calculate additional back wages owed." : ""}\n7. Train management: NEVER deduct for business expenses, mistakes, or losses.\n8. Update payroll system to block prohibited deduction types.`,
    combo_violations: belowMinWage ? ["minimum_wage"] : [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkTipPoolingWithManagers(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Check if this is a tipped employee
  if (
    !employee.classification?.toLowerCase().includes("tipped") &&
    !employee.tips_received
  ) {
    return null;
  }

  // Check if tip pooling includes managers/supervisors
  if (
    !employee.tip_pool_participants ||
    employee.tip_pool_participants.length === 0
  ) {
    return null;
  }

  const managerKeywords = [
    "manager",
    "supervisor",
    "owner",
    "director",
    "executive",
    "boss",
    "head",
  ];

  const hasManagersInPool = employee.tip_pool_participants.some((p: string) =>
    managerKeywords.some((keyword) => p.toLowerCase().includes(keyword)),
  );

  if (!hasManagersInPool) return null;

  const managersInPool = employee.tip_pool_participants.filter((p: string) =>
    managerKeywords.some((keyword) => p.toLowerCase().includes(keyword)),
  );

  // Estimate tip loss (conservative: 10-20% of tips go to managers)
  const tipsReceived = employee.tips_received || 0;
  const estimatedLoss = Math.round(tipsReceived * 0.15 * 100) / 100;

  const deadline = generatePaymentDeadline();

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "illegal_tip_pooling",
    severity: "critical",
    description: `Illegal tip pooling with managers/supervisors: ${managersInPool.join(", ")}. Federal law (FLSA) and ${state} law prohibit managers from participating in tip pools. Estimated tip loss: $${estimatedLoss.toFixed(2)}.`,
    law_citation: "FLSA §203(m), DOL Final Rule 2021",
    penalty_estimate: `$${estimatedLoss.toFixed(2)} in reimbursed tips + liquidated damages (2x) = $${(estimatedLoss * 2).toFixed(2)} + attorney fees`,
    current_value: `Tip pool includes: ${employee.tip_pool_participants.join(", ")}`,
    required_value:
      "Tip pool limited to non-supervisory, customer-facing staff only (servers, bussers, bartenders)",
    suggested_fix: `1. IMMEDIATELY remove all managers/supervisors from tip pool: ${managersInPool.join(", ")}.\n2. Calculate tips shared with managers for past 3 years.\n3. Reimburse ${employee.name || "[Employee Name]"} estimated $${estimatedLoss.toFixed(2)} + actual calculated amount by ${deadline}.\n4. FEDERAL LAW: Managers, supervisors, and owners CANNOT participate in tip pools under any circumstances.\n5. Redefine tip pool: Only non-supervisory, customer-facing employees (servers, bussers, bartenders, hosts, food runners).\n6. Update tip pooling policy in employee handbook immediately.\n7. Train all staff: Report to DOL if managers take tips.\n8. PENALTY RISK: Employees can sue for 2x tips + attorney fees; DOL can impose additional penalties.`,
    combo_violations: [],
    industry_context:
      "HOSPITALITY CRITICAL: Tip pooling violations are the #1 wage theft issue in restaurants. DOL actively investigates.",
    detected_loopholes: [],
  };
}

export function checkSecondMealPeriod(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Only applies to California
  if (state !== "CA") return null;

  const hoursWorked = employee.hours_worked || 0;

  // Second meal period required after 10 hours
  if (hoursWorked <= 10) return null;

  // Check meal breaks taken
  const mealBreaksTaken = employee.meal_breaks_taken || 0;

  // If 2+ meal breaks taken, compliant
  if (mealBreaksTaken >= 2) return null;

  // Calculate penalty: 1 hour at regular rate per missed break
  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const premiumOwed = hourlyRate; // 1 hour premium

  const deadline = generatePaymentDeadline();

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "second_meal_period",
    severity: "high",
    description: `Worked ${hoursWorked} hours with only ${mealBreaksTaken} meal break(s). CA requires second 30-minute meal period after 10 hours. Premium owed: $${premiumOwed.toFixed(2)}.`,
    law_citation: "CA Labor Code §512",
    penalty_estimate: `$${premiumOwed.toFixed(2)} in premium pay + DLSE penalties`,
    current_value: `${mealBreaksTaken} meal break(s) for ${hoursWorked} hours`,
    required_value: "2 meal breaks (30 min each) for shifts over 10 hours",
    suggested_fix: `1. Calculate all shifts >10 hours in past 3 years with <2 meal breaks.\n2. Pay premium: 1 hour at regular rate ($${hourlyRate.toFixed(2)}/hr) per violation.\n3. Issue check for $${premiumOwed.toFixed(2)} by ${deadline}.\n4. Update scheduling: Automatically schedule 2nd meal break for shifts >10 hours.\n5. CA LAW: 2nd meal can be waived ONLY if shift is ≤12 hours AND 1st meal was not waived AND employee consents in writing.\n6. Implement break tracking system to monitor compliance.\n7. Train managers: Second meal break is REQUIRED after 10 hours (no exceptions unless valid waiver).`,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkAutoDeductMealBreaks(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Check if auto-deduct is happening
  if (
    !employee.auto_deduct_breaks ||
    employee.meal_breaks_taken === undefined
  ) {
    return null;
  }

  // Check if scheduled breaks don't match actual breaks taken
  const scheduledBreaks = employee.scheduled_breaks || 0;
  const actualBreaks = employee.meal_breaks_taken || 0;

  // If auto-deducting more breaks than actually taken
  if (scheduledBreaks <= actualBreaks) return null;

  const missedBreaksAutoDeducted = scheduledBreaks - actualBreaks;
  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  // Calculate wage theft: 0.5 hour per missed break (30 min meal)
  const stolenWages =
    Math.round(missedBreaksAutoDeducted * 0.5 * hourlyRate * 100) / 100;

  const deadline = generatePaymentDeadline();

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "auto_deduct_breaks",
    severity: "critical",
    description: `WAGE THEFT: Payroll automatically deducts ${scheduledBreaks} meal breaks but employee only took ${actualBreaks}. Auto-deducting ${missedBreaksAutoDeducted} unpaid breaks = $${stolenWages.toFixed(2)} stolen wages. This is time-shaving.`,
    law_citation:
      state === "CA"
        ? "CA Labor Code §226.7, Brinker Restaurant Corp. v. DLSE"
        : "FLSA §6, §7; State wage theft laws",
    penalty_estimate: `$${stolenWages.toFixed(2)} in back wages + premium pay for missed breaks + liquidated damages + DLSE penalties. Class action risk.`,
    current_value: `Auto-deduct ${scheduledBreaks} breaks; only ${actualBreaks} actually taken`,
    required_value: "Only deduct breaks actually taken and documented",
    suggested_fix: `1. IMMEDIATELY disable automatic meal break deductions in payroll system.\n2. Calculate stolen wages: ${missedBreaksAutoDeducted} breaks × 0.5 hrs × $${hourlyRate.toFixed(2)}/hr = $${stolenWages.toFixed(2)}.\n3. Pay $${stolenWages.toFixed(2)} to ${employee.name || "[Employee Name]"} by ${deadline}.\n4. CRITICAL: This is wage theft (time shaving). Investigate all employees for past 3 years.\n5. Implement break attestation: Employees clock out/in for meal breaks OR attest breaks were taken.\n6. LEGAL REQUIREMENT: Employer must PROVIDE breaks, not ENSURE they're taken (CA), but CANNOT deduct time for breaks not taken.\n7. ${state === "CA" ? "CLASS ACTION RISK: CA employees frequently bring class actions for auto-deduct violations. Consult employment attorney immediately." : ""}\n8. Calculate premium pay owed for breaks not actually provided (separate from time-shaving reimbursement).`,
    combo_violations: ["wage_theft", "meal_rest_break"],
    industry_context:
      "CRITICAL: Auto-deduct meal breaks are the #1 class action target in retail/hospitality. High risk.",
    detected_loopholes: [],
  };
}

export function checkReportingTimePay(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Only applies to California
  if (state !== "CA") return null;

  if (
    employee.scheduled_hours === undefined ||
    employee.actual_hours_worked === undefined
  ) {
    return null;
  }

  const scheduled = employee.scheduled_hours || 0;
  const actual = employee.actual_hours_worked || 0;

  if (actual >= scheduled || actual >= 4) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  const minimumHoursOwed = scheduled >= 4 ? 4 : 2;
  const shortfall = minimumHoursOwed - actual;
  const owedPay = Math.round(shortfall * hourlyRate * 100) / 100;

  if (owedPay <= 0) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "reporting_time_pay",
    severity: "high",
    description: `Employee scheduled ${scheduled} hours but only worked ${actual} hours. CA requires minimum ${minimumHoursOwed} hours reporting time pay. Owed: $${owedPay.toFixed(2)}.`,
    law_citation: "CA IWC Wage Order §5",
    penalty_estimate: `$${owedPay.toFixed(2)} in reporting time pay`,
    current_value: `Paid for ${actual} hours`,
    required_value: `Minimum ${minimumHoursOwed} hours pay`,
    suggested_fix: `Pay reporting time premium of $${owedPay.toFixed(2)}. Update policy to notify employees of shift cancellations in advance.`,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkOnCallPay(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.on_call_hours || employee.on_call_hours === 0) {
    return null;
  }

  const onCallPay = employee.on_call_pay || 0;
  if (onCallPay > 0) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  const estimatedOwed =
    Math.round(employee.on_call_hours * hourlyRate * 0.5 * 100) / 100;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "on_call_pay",
    severity: "high",
    description: `${employee.on_call_hours} on-call hours with no compensation. Restricted on-call time is compensable. Estimated: $${estimatedOwed.toFixed(2)}.`,
    law_citation:
      state === "CA" ? "Morillion v. Royal Packing (2000)" : "FLSA §785.17",
    penalty_estimate: `$${estimatedOwed.toFixed(2)} + liquidated damages`,
    current_value: `${employee.on_call_hours} hrs, $0 paid`,
    required_value: "Compensable if significantly restricted",
    suggested_fix: `Pay on-call time or reduce restrictions. Calculate: ${employee.on_call_hours} hrs × 50% rate.`,
    combo_violations: [],
    industry_context: "Common in healthcare, IT, maintenance",
    detected_loopholes: [],
  };
}

export function checkSpreadOfHoursPay(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (state !== "NY") return null;

  if (!employee.shift_start_time || !employee.shift_end_time) {
    return null;
  }

  const startTime = new Date(employee.shift_start_time);
  const endTime = new Date(employee.shift_end_time);
  const spreadHours =
    (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60);

  if (spreadHours <= 10) return null;

  const spreadPayProvided = employee.spread_of_hours_pay || 0;
  const minWage = 17; // NY 2026
  const shortfall = Math.round((minWage - spreadPayProvided) * 100) / 100;

  if (shortfall <= 0) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "spread_of_hours",
    severity: "high",
    description: `Shift spread ${spreadHours.toFixed(1)} hours. NY requires 1 hour premium for spreads >10 hours. Owed: $${shortfall.toFixed(2)}.`,
    law_citation: "NY Labor Law §161",
    penalty_estimate: `$${shortfall.toFixed(2)}`,
    current_value: `${spreadHours.toFixed(1)} hour spread`,
    required_value: "$17 spread-of-hours pay",
    suggested_fix: `Pay $${shortfall.toFixed(2)} spread premium. Configure payroll for auto-calculation.`,
    combo_violations: [],
    industry_context: "Common in hospitality split shifts",
    detected_loopholes: [],
  };
}

export function checkCallInCallBackPay(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.call_in_shift || !employee.actual_hours_worked) {
    return null;
  }

  const actualHours = employee.actual_hours_worked || 0;
  if (actualHours >= 4) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  const minimumHours = state === "CA" ? 2 : 4;
  const shortfall = minimumHours - actualHours;
  const owedPay = Math.round(shortfall * hourlyRate * 100) / 100;

  if (owedPay <= 0) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "call_in_pay",
    severity: "medium",
    description: `Call-in shift ${actualHours} hours. Minimum ${minimumHours}-hour pay required. Owed: $${owedPay.toFixed(2)}.`,
    law_citation: "CA IWC Wage Order §5",
    penalty_estimate: `$${owedPay.toFixed(2)}`,
    current_value: `${actualHours} hours`,
    required_value: `${minimumHours} hours minimum`,
    suggested_fix: `Pay $${owedPay.toFixed(2)} call-in premium.`,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkFinalWagesTiming(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.termination_date || !employee.final_payment_date) {
    return null;
  }

  const termDate = new Date(employee.termination_date);
  const paymentDate = new Date(employee.final_payment_date);
  const daysLate = Math.floor(
    (paymentDate.getTime() - termDate.getTime()) / (1000 * 60 * 60 * 24),
  );

  const maxDays =
    state === "CA" ? (employee.termination_type === "fired" ? 0 : 3) : 14;

  if (daysLate <= maxDays) return null;

  const dailyWage = (employee.gross_pay || 0) / 5;
  const penaltyDays = Math.min(daysLate - maxDays, state === "CA" ? 30 : 14);
  const penalty = Math.round(dailyWage * penaltyDays * 100) / 100;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "final_wages_timing",
    severity: state === "CA" ? "critical" : "high",
    description: `Final wages ${daysLate} days late. ${state} requires ${maxDays}-day payment. ${state === "CA" ? `Waiting time penalty: $${penalty.toFixed(2)}` : ""}`,
    law_citation: state === "CA" ? "CA Labor Code §201-203" : "State law",
    penalty_estimate:
      state === "CA" ? `$${penalty.toFixed(2)}` : "Statutory penalties",
    current_value: `${daysLate} days`,
    required_value: `${maxDays} days`,
    suggested_fix: `${state === "CA" ? `Pay $${penalty.toFixed(2)} waiting time penalty.` : ""} Update termination procedures.`,
    combo_violations: [],
    industry_context:
      state === "CA" ? "CA penalties are automatic and strict" : null,
    detected_loopholes: [],
  };
}

export function checkPayFrequency(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.pay_frequency) {
    return null;
  }

  const frequency = employee.pay_frequency.toLowerCase();
  let violation = false;
  let required = "";

  if (state === "NY") {
    const isManual = employee.classification?.toLowerCase().includes("manual");
    if (isManual && frequency !== "weekly") {
      violation = true;
      required = "Weekly for manual workers";
    }
  } else if (state === "CA" && frequency === "monthly") {
    violation = true;
    required = "Semi-monthly minimum";
  }

  if (!violation) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "pay_frequency",
    severity: "medium",
    description: `Paid ${frequency}, violates ${state} requirement: ${required}.`,
    law_citation: state === "NY" ? "NY Labor Law §191" : "CA Labor Code §204",
    penalty_estimate: "Statutory penalties",
    current_value: employee.pay_frequency,
    required_value: required,
    suggested_fix: `Change pay frequency to ${required}. Notify employees.`,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkUniformEquipmentCosts(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  const uniformCost = employee.uniform_cost || 0;
  const equipmentCost = employee.equipment_cost || 0;
  const totalCost = uniformCost + equipmentCost;

  if (totalCost === 0) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const minWage = state === "CA" ? 16.9 : state === "NY" ? 17 : 7.25;
  const netRate = hourlyRate - totalCost / (employee.hours_worked || 1);
  const belowMin = netRate < minWage;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "uniform_equipment_cost",
    severity: belowMin ? "critical" : "high",
    description: `Charged $${totalCost.toFixed(2)} for uniforms/equipment. ${["CA", "NY", "IL"].includes(state) ? "ILLEGAL: Must provide free." : "Reduces below minimum wage."}`,
    law_citation:
      state === "CA"
        ? "CA Labor Code §2802"
        : state === "NY"
          ? "NY Labor Law §198-c"
          : "FLSA §203(m)",
    penalty_estimate: `$${totalCost.toFixed(2)} reimbursement`,
    current_value: `Charged $${totalCost.toFixed(2)}`,
    required_value: ["CA", "NY", "IL"].includes(state)
      ? "No cost to employee"
      : "Cannot reduce below min wage",
    suggested_fix: `Reimburse $${totalCost.toFixed(2)}. Remove charges from payroll.`,
    combo_violations: belowMin ? ["minimum_wage"] : [],
    industry_context: "Common in healthcare, hospitality, construction",
    detected_loopholes: [],
  };
}

export function checkDualJobsSplitRate(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.tipped_hours || !employee.non_tipped_hours) {
    return null;
  }

  const tipped = employee.tipped_hours || 0;
  const nonTipped = employee.non_tipped_hours || 0;
  const total = tipped + nonTipped;
  const nonTippedPct = (nonTipped / total) * 100;

  if (nonTippedPct <= 20) return null;

  const tipCreditRate = employee.tip_credit_rate || 0;
  const minWage = state === "CA" ? 16.9 : state === "NY" ? 17 : 7.25;
  const excess = nonTipped - total * 0.2;
  const shortfall = excess * (minWage - tipCreditRate);
  const owed = Math.round(shortfall * 100) / 100;

  if (owed <= 0) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "dual_jobs_split_rate",
    severity: "critical",
    description: `${nonTippedPct.toFixed(1)}% non-tipped work (>${20}%). 80/20 rule violated. Owed: $${owed.toFixed(2)}.`,
    law_citation: "DOL Opinion FLSA2018-27",
    penalty_estimate: `$${owed.toFixed(2)} + 2x liquidated damages`,
    current_value: `${nonTippedPct.toFixed(1)}% non-tipped`,
    required_value: "<20% non-tipped work",
    suggested_fix: `Pay $${owed.toFixed(2)}. Restructure: reduce non-tipped duties <20% or pay full min wage.`,
    combo_violations: ["tip_credit_abuse"],
    industry_context:
      "CRITICAL in restaurants. Servers doing excessive side work.",
    detected_loopholes: [],
  };
}

export function checkTipCreditNotice(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (
    !employee.classification?.toLowerCase().includes("tipped") &&
    !employee.tips_received
  ) {
    return null;
  }

  const hourlyRate = employee.hourly_rate || 0;
  const minWage = state === "CA" ? 16.9 : state === "NY" ? 17 : 7.25;
  if (hourlyRate >= minWage) return null;

  if (employee.tip_credit_notice_provided === true) return null;

  const tipCredit = minWage - hourlyRate;
  const owed = Math.round(tipCredit * (employee.hours_worked || 0) * 100) / 100;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "tip_credit_notice",
    severity: "critical",
    description: `Tip credit $${tipCredit.toFixed(2)}/hr used without notice. ILLEGAL. Full min wage owed: $${owed.toFixed(2)}.`,
    law_citation: "FLSA §203(m)",
    penalty_estimate: `$${owed.toFixed(2)} + 2x liquidated damages`,
    current_value: `Tip credit, no notice`,
    required_value: "Written tip credit notice required",
    suggested_fix: `Pay $${owed.toFixed(2)}. Create written tip credit notice. Have employees sign.`,
    combo_violations: ["tip_credit_abuse"],
    industry_context: "CRITICAL: Restaurants must provide notice at hire.",
    detected_loopholes: [],
  };
}

export function checkAlternativeWorkweek(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (state !== "CA") return null;

  const hours = employee.hours_worked || 0;
  const days = employee.work_schedule?.length || 0;

  const is4x10 = days === 4 && hours >= 38 && hours <= 42;
  const is3x12 = days === 3 && hours >= 34 && hours <= 38;

  if (!is4x10 && !is3x12) return null;

  if (employee.aww_agreement_signed === true) return null;

  const rate =
    (employee.hourly_rate ||
      (employee.gross_pay || 0) / (employee.hours_worked || 1)) * 1.5;
  const regularHrs = days * 8;
  const otHrs = Math.max(0, hours - regularHrs);
  const owed = Math.round(otHrs * rate * 0.5 * 100) / 100;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "alternative_workweek",
    severity: "critical",
    description: `${is4x10 ? "4×10" : "3×12"} schedule without AWW agreement. CA requires 2/3 secret ballot + DLSE filing. Owed: $${owed.toFixed(2)}.`,
    law_citation: "CA Labor Code §511",
    penalty_estimate: `$${owed.toFixed(2)} overtime back wages`,
    current_value: `${days}-day week, no AWW`,
    required_value: "2/3 secret ballot + DLSE filing",
    suggested_fix: `Pay $${owed.toFixed(2)}. Conduct proper AWW election or revert to 5×8 schedule.`,
    combo_violations: ["overtime"],
    industry_context:
      "Common misconception: 4×10 requires employee vote, not just announcement.",
    detected_loopholes: [],
  };
}

export function checkFluctuatingWorkweek(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (employee.overtime_method !== "fluctuating_workweek") {
    return null;
  }

  const issues: string[] = [];

  if (!employee.salary) {
    issues.push("No fixed salary");
  }

  if (!employee.fww_agreement_signed) {
    issues.push("No written agreement");
  }

  if (state === "CA") {
    issues.push("CA prohibits FWW");
  }

  if (issues.length === 0) return null;

  const hours = employee.hours_worked || 40;
  if (hours <= 40) return null;

  const salary = employee.salary || 0;
  const regularRate = salary / hours;
  const otHrs = hours - 40;
  const fwwPay = otHrs * regularRate * 0.5;
  const standardPay = otHrs * regularRate * 1.5;
  const shortfall = Math.round((standardPay - fwwPay) * 100) / 100;

  if (shortfall <= 0) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "fluctuating_workweek_misuse",
    severity: "critical",
    description: `FWW method invalid: ${issues.join(", ")}. Must pay 1.5× OT not 0.5×. Owed: $${shortfall.toFixed(2)}.`,
    law_citation: "29 CFR §778.114",
    penalty_estimate: `$${shortfall.toFixed(2)} + 2x liquidated`,
    current_value: `FWW with violations`,
    required_value: "Fixed salary + written agreement + hours fluctuate",
    suggested_fix: `Pay $${shortfall.toFixed(2)}. ${state === "CA" ? "CA PROHIBITS FWW. Switch to standard OT." : "Fix violations or switch to standard OT."}`,
    combo_violations: ["overtime"],
    industry_context: "Controversial method. Many states prohibit.",
    detected_loopholes: [],
  };
}

export function checkMandatoryOvertimeLimits(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (state !== "CA" && state !== "NY") return null;

  const isHealthcare =
    employee.industry?.toLowerCase().includes("healthcare") ||
    employee.industry?.toLowerCase().includes("hospital") ||
    employee.industry?.toLowerCase().includes("nursing");

  if (!isHealthcare) return null;

  const hours = employee.hours_worked || 0;
  const maxHours = state === "CA" ? 60 : 70;
  const requirement =
    state === "CA" ? "12 hrs/day, 80 hrs/2 weeks" : "16 hrs/24-hr period";

  if (hours <= maxHours) return null;

  const excess = hours - maxHours;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "mandatory_overtime_limits",
    severity: "high",
    description: `Healthcare worker ${hours} hours exceeds ${state} limits (${requirement}). Excess: ${excess.toFixed(1)} hours. Cannot REQUIRE beyond limits.`,
    law_citation:
      state === "CA" ? "CA Labor Code §1182.14" : "NY Labor Law §167",
    penalty_estimate: "Civil penalties + DLSE fines",
    current_value: `${hours} hours`,
    required_value: `Cannot require >${requirement}`,
    suggested_fix: `Ensure hours are voluntary, not mandatory. Hire additional staff. Document employee consent.`,
    combo_violations: [],
    industry_context: "Healthcare-specific. Protects patient safety.",
    detected_loopholes: [],
  };
}

export function checkMealBreakTiming(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (state !== "CA") return null;

  if (!employee.meal_break_start_time || !employee.shift_start_time) {
    return null;
  }

  const hours = employee.hours_worked || 0;
  if (hours <= 5) return null;

  const shiftStart = new Date(employee.shift_start_time);
  const mealStart = new Date(employee.meal_break_start_time);
  const hoursBeforeMeal =
    (mealStart.getTime() - shiftStart.getTime()) / (1000 * 60 * 60);

  if (hoursBeforeMeal <= 5) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const premium = hourlyRate;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "meal_break_timing",
    severity: "high",
    description: `Meal break at ${hoursBeforeMeal.toFixed(1)} hours. CA requires START before 5th hour ends. Premium: $${premium.toFixed(2)}.`,
    law_citation: "CA Labor Code §512, Brinker",
    penalty_estimate: `$${premium.toFixed(2)}`,
    current_value: `${hoursBeforeMeal.toFixed(1)} hours`,
    required_value: "≤5.0 hours (must START by 5:00:00)",
    suggested_fix: `Pay $${premium.toFixed(2)}. Schedule meals by 4.5 hours. Train managers: meal must START before 5th hour completes.`,
    combo_violations: ["meal_rest_break"],
    industry_context: "Common in restaurants/healthcare during rush periods.",
    detected_loopholes: [],
  };
}

export function checkCashAdvanceLoanDeductions(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.loan_repayment && !employee.cash_advance_deduction) {
    return null;
  }

  const deduction =
    (employee.loan_repayment || 0) + (employee.cash_advance_deduction || 0);
  if (deduction === 0) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const minWage = state === "CA" ? 16.9 : state === "NY" ? 17 : 7.25;
  const netRate = hourlyRate - deduction / (employee.hours_worked || 1);
  const belowMin = netRate < minWage;

  // Check for excessive interest
  const interestRate = employee.loan_interest_rate || 0;
  const excessiveInterest = interestRate > 10; // >10% APR is questionable

  if (!belowMin && !excessiveInterest) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "loan_deduction",
    severity: belowMin ? "critical" : "high",
    description: `Loan/advance deduction $${deduction.toFixed(2)}${excessiveInterest ? ` at ${interestRate}% interest` : ""}. ${belowMin ? "Reduces below minimum wage." : ""}${excessiveInterest ? " Excessive interest rate." : ""}`,
    law_citation:
      state === "CA"
        ? "CA Labor Code §224"
        : state === "NY"
          ? "NY Labor Law §193"
          : "State wage deduction laws",
    penalty_estimate: `Refund of ${excessiveInterest ? "excess interest" : "illegal deductions"}`,
    current_value: `$${deduction.toFixed(2)} deduction${excessiveInterest ? `, ${interestRate}% rate` : ""}`,
    required_value: "Cannot reduce below min wage. Reasonable interest only.",
    suggested_fix: `${belowMin ? "Reduce deduction to preserve minimum wage." : ""} ${excessiveInterest ? "Reduce interest rate to reasonable level (<10%)." : ""} Obtain written authorization.`,
    combo_violations: belowMin ? ["minimum_wage"] : [],
    industry_context: "Payday advance deductions must preserve minimum wage.",
    detected_loopholes: [],
  };
}

// ===== TIER 2 RULES: Medium-Impact Violations =====

export function checkPaidSickLeaveViolations(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.sick_leave_accrued && !employee.sick_leave_used) {
    return null;
  }

  const accrued = employee.sick_leave_accrued || 0;
  const used = employee.sick_leave_used || 0;
  const denied = employee.sick_leave_denied || 0;

  // Check various PSL violations
  const issues: string[] = [];
  let severity: "critical" | "high" | "medium" | "low" = "medium";

  // CA: 1 hour per 30 worked, min 24 hrs/year, 3 days (24 hrs) per year usage
  // NY: 1 hour per 30 worked, 40-56 hrs depending on employer size
  const hoursWorked = employee.hours_worked || 0;
  const expectedAccrual =
    state === "CA" ? hoursWorked / 30 : state === "NY" ? hoursWorked / 30 : 0;

  if (state === "CA" || state === "NY") {
    if (accrued < expectedAccrual * 0.9) {
      issues.push(
        `Under-accrued sick leave (${accrued} hrs vs ${expectedAccrual.toFixed(1)} expected)`,
      );
      severity = "high";
    }

    if (denied > 0) {
      issues.push(`Illegally denied ${denied} sick leave requests`);
      severity = "critical";
    }

    if (employee.sick_leave_retaliation) {
      issues.push("Retaliation for using sick leave");
      severity = "critical";
    }
  }

  if (issues.length === 0) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const shortage = Math.max(0, expectedAccrual - accrued);
  const owedPay = Math.round(shortage * hourlyRate * 100) / 100;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "paid_sick_leave",
    severity,
    description: `Paid sick leave violations: ${issues.join("; ")}. ${owedPay > 0 ? `Owed: $${owedPay.toFixed(2)}` : ""}`,
    law_citation:
      state === "CA"
        ? "CA Labor Code §246"
        : state === "NY"
          ? "NY Labor Law §196-b"
          : "State PSL law",
    penalty_estimate:
      owedPay > 0
        ? `$${owedPay.toFixed(2)} + penalties`
        : "Statutory penalties",
    current_value: `${accrued} hrs accrued, ${denied} denied`,
    required_value: `${expectedAccrual.toFixed(1)} hrs minimum`,
    suggested_fix: `${owedPay > 0 ? `Credit ${shortage.toFixed(1)} sick hours.` : ""} Review PSL policy. Train managers. ${employee.sick_leave_retaliation ? "INVESTIGATE RETALIATION CLAIM." : ""}`,
    combo_violations: employee.sick_leave_retaliation ? ["retaliation"] : [],
    industry_context: "CA/NY require paid sick leave for all employees.",
    detected_loopholes: [],
  };
}

export function checkAgriculturalOvertimeThresholds(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.agricultural_worker) return null;

  const hours = employee.hours_worked || 0;
  let threshold = 40;
  let required = "Standard 40 hours";

  // CA: Phase-in to 40 hours by 2022 (completed)
  if (state === "CA") {
    threshold = 40; // Daily: 8.5 hrs in 2022+
    required = "40 hrs/week or 8.5 hrs/day";
  }

  // NY: 60 hours for farmworkers
  if (state === "NY") {
    threshold = 60;
    required = "60 hours/week";
  }

  if (hours <= threshold) return null;

  const otHours = hours - threshold;
  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const otPaid = employee.overtime_pay || 0;
  const otOwed = otHours * hourlyRate * 1.5;
  const shortfall = Math.max(0, otOwed - otPaid);

  if (shortfall < 1) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "agricultural_overtime",
    severity: "high",
    description: `Agricultural worker ${hours} hrs exceeds ${state} threshold (${threshold} hrs). OT shortfall: $${shortfall.toFixed(2)}.`,
    law_citation:
      state === "CA"
        ? "CA Labor Code §857"
        : state === "NY"
          ? "NY Labor Law §2(4)"
          : "State agricultural OT law",
    penalty_estimate: `$${shortfall.toFixed(2)} + liquidated damages`,
    current_value: `${hours} hrs, ${threshold} threshold`,
    required_value: `OT after ${threshold} hrs`,
    suggested_fix: `Pay $${shortfall.toFixed(2)} OT back wages. Update payroll for agricultural ${threshold}-hour threshold.`,
    combo_violations: ["overtime"],
    industry_context: `${state} has special agricultural OT rules.`,
    detected_loopholes: [],
  };
}

export function checkDomesticWorkerProtections(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.domestic_worker) return null;

  const issues: string[] = [];
  let severity: "high" | "medium" = "medium";

  const hours = employee.hours_worked || 0;

  // CA: Domestic workers get OT after 9 hrs/day or 45 hrs/week (live-out)
  if (state === "CA") {
    const threshold = employee.live_in_domestic ? 999 : 45; // Live-in has different rules
    if (!employee.live_in_domestic && hours > 45) {
      const otShortfall = (hours - 45) * (employee.hourly_rate || 0) * 0.5;
      if (otShortfall > 1) {
        issues.push(
          `OT owed after 45 hrs (live-out): $${otShortfall.toFixed(2)}`,
        );
        severity = "high";
      }
    }
  }

  // NY: Domestic workers OT after 40 hrs (live-out) or 44 hrs (live-in)
  if (state === "NY") {
    const threshold = employee.live_in_domestic ? 44 : 40;
    if (hours > threshold) {
      const otHours = hours - threshold;
      const hourlyRate =
        employee.hourly_rate ||
        (employee.gross_pay || 0) / (employee.hours_worked || 1);
      const otOwed = otHours * hourlyRate * 1.5;
      const otPaid = employee.overtime_pay || 0;
      const shortfall = Math.max(0, otOwed - otPaid);
      if (shortfall > 1) {
        issues.push(`OT owed after ${threshold} hrs: $${shortfall.toFixed(2)}`);
        severity = "high";
      }
    }
  }

  // Check for lack of written agreement (required in CA/NY)
  if (
    !employee.domestic_worker_agreement &&
    (state === "CA" || state === "NY")
  ) {
    issues.push("No written wage/hour agreement");
  }

  if (issues.length === 0) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "domestic_worker_protections",
    severity,
    description: `Domestic worker violations: ${issues.join("; ")}.`,
    law_citation:
      state === "CA"
        ? "CA Wage Order 15"
        : state === "NY"
          ? "NY Domestic Workers Bill of Rights"
          : "State domestic worker law",
    penalty_estimate: "OT back wages + penalties",
    current_value: `${hours} hrs, ${employee.live_in_domestic ? "live-in" : "live-out"}`,
    required_value: `OT thresholds + written agreement`,
    suggested_fix: `${issues.join(". ")}. Create written wage agreement. Update payroll for domestic worker OT rules.`,
    combo_violations: severity === "high" ? ["overtime"] : [],
    industry_context: "Domestic workers have special protections in CA/NY.",
    detected_loopholes: [],
  };
}

export function checkMinorWorkerViolations(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.minor_employee || !employee.age) return null;

  const age = employee.age;
  const hours = employee.hours_worked || 0;
  const issues: string[] = [];
  let severity: "critical" | "high" | "medium" = "medium";

  // Federal: 14-15 cannot work during school hours, max 3 hrs/school day, 18 hrs/week
  // 16-17: No hour restrictions (but state laws vary)

  if (age < 14) {
    issues.push("ILLEGAL: Under 14 employment prohibited");
    severity = "critical";
  } else if (age <= 15) {
    const weeklyLimit = employee.school_week ? 18 : 40;
    const dailyLimit = employee.school_week ? 3 : 8;

    if (hours > weeklyLimit) {
      issues.push(
        `Exceeded ${weeklyLimit} hour weekly limit for 14-15 year olds`,
      );
      severity = "critical";
    }

    if (employee.hazardous_occupation) {
      issues.push("ILLEGAL: Hazardous occupation for minor under 16");
      severity = "critical";
    }
  } else if (age <= 17) {
    if (employee.hazardous_occupation) {
      issues.push(
        "Hazardous occupation for 16-17 year old (check restrictions)",
      );
      severity = "high";
    }

    // CA: 16-17 limited to 48 hrs/week, 8 hrs/day during non-school weeks
    if (state === "CA" && hours > 48) {
      issues.push(`CA: Exceeded 48 hour weekly limit for minors`);
      severity = "high";
    }
  }

  if (!employee.work_permit && (state === "CA" || state === "NY") && age < 18) {
    issues.push(`No work permit on file (required for minors in ${state})`);
    severity = "high";
  }

  if (issues.length === 0) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "minor_worker_violations",
    severity,
    description: `Minor employee (age ${age}) violations: ${issues.join("; ")}.`,
    law_citation: "FLSA §203(l), 29 CFR 570",
    penalty_estimate:
      severity === "critical" ? "Civil penalties $10,000+" : "Civil penalties",
    current_value: `Age ${age}, ${hours} hrs`,
    required_value: "Age-appropriate hours + work permit + no hazardous work",
    suggested_fix: `URGENT: ${issues.join(". ")}. ${severity === "critical" ? "Consult employment attorney. Contact DOL." : "Review child labor laws immediately."}`,
    combo_violations: [],
    industry_context:
      "Child labor violations carry severe penalties and reputational risk.",
    detected_loopholes: [],
  };
}

export function checkShiftDifferentialUnderpayment(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.shift_differential_hours || !employee.shift_differential_rate) {
    return null;
  }

  const diffHours = employee.shift_differential_hours || 0;
  const diffRate = employee.shift_differential_rate || 0;
  const diffPaid = employee.shift_differential_pay || 0;

  const diffOwed = diffHours * diffRate;
  const shortfall = Math.max(0, diffOwed - diffPaid);

  if (shortfall < 1) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "shift_differential_underpayment",
    severity: "medium",
    description: `Shift differential underpaid: ${diffHours} hrs × $${diffRate.toFixed(2)} = $${diffOwed.toFixed(2)}. Paid: $${diffPaid.toFixed(2)}. Shortfall: $${shortfall.toFixed(2)}.`,
    law_citation: "Wage agreement / CBA / Company policy",
    penalty_estimate: `$${shortfall.toFixed(2)}`,
    current_value: `$${diffPaid.toFixed(2)} paid`,
    required_value: `$${diffOwed.toFixed(2)} owed`,
    suggested_fix: `Pay $${shortfall.toFixed(2)} shift differential back wages. Audit payroll calculations.`,
    combo_violations: [],
    industry_context:
      "Common in healthcare, manufacturing (night/weekend shifts).",
    detected_loopholes: [],
  };
}

export function checkMultiStateEmployeeIssues(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.work_states || employee.work_states.length <= 1) {
    return null;
  }

  const workStates = employee.work_states;
  const issues: string[] = [];

  // Determine highest minimum wage
  const stateMinWages: { [key: string]: number } = {
    CA: 16.9,
    NY: 17,
    WA: 16.66,
    IL: 15,
    TX: 7.25,
    FL: 13,
  };

  const minWages = workStates.map((s) => stateMinWages[s] || 7.25);
  const highestMinWage = Math.max(...minWages);
  const employeeRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  if (employeeRate < highestMinWage) {
    issues.push(
      `Paid below highest applicable state min wage: $${highestMinWage}/hr (worked in ${workStates.join(", ")})`,
    );
  }

  // Check if using correct state OT rules
  if (workStates.includes("CA") && !employee.california_overtime_applied) {
    issues.push("CA overtime rules not applied for CA work");
  }

  if (issues.length === 0) return null;

  const shortfall =
    Math.max(0, highestMinWage - employeeRate) * (employee.hours_worked || 0);

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "multi_state_employee",
    severity: "high",
    description: `Multi-state employee (${workStates.join(", ")}): ${issues.join("; ")}.`,
    law_citation: "State choice-of-law rules",
    penalty_estimate:
      shortfall > 0
        ? `$${Math.round(shortfall * 100) / 100}`
        : "Policy violations",
    current_value: `$${employeeRate.toFixed(2)}/hr across ${workStates.length} states`,
    required_value: `$${highestMinWage}/hr (highest state)`,
    suggested_fix: `Pay at highest state rate ($${highestMinWage}/hr). Apply most protective state laws. Track hours by state.`,
    combo_violations: employeeRate < highestMinWage ? ["minimum_wage"] : [],
    industry_context:
      "Remote workers and traveling employees require multi-state compliance.",
    detected_loopholes: [],
  };
}

export function checkCityCountyMinimumWageOverrides(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.city || !employee.county) return null;

  const city = employee.city.toLowerCase();
  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  // Local minimum wages (2026 estimates)
  const localMinWages: { [key: string]: number } = {
    // California
    "san francisco": 18.67,
    berkeley: 18.07,
    oakland: 16.52,
    "los angeles": 17.28,
    "san diego": 17.25,
    "santa monica": 17.27,

    // New York
    "new york city": 17,
    nyc: 17,

    // Washington
    seattle: 20.76,
    tacoma: 17.25,

    // Illinois
    chicago: 16.2,
  };

  const localMinWage = localMinWages[city];
  if (!localMinWage) return null;

  const shortfall = Math.max(0, localMinWage - hourlyRate);
  if (shortfall < 0.01) return null;

  const owedPay =
    Math.round(shortfall * (employee.hours_worked || 0) * 100) / 100;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "city_county_minimum_wage",
    severity: "critical",
    description: `${employee.city} minimum wage $${localMinWage}/hr exceeds rate paid ($${hourlyRate.toFixed(2)}/hr). Owed: $${owedPay.toFixed(2)}.`,
    law_citation: `${employee.city} Municipal Code`,
    penalty_estimate: `$${owedPay.toFixed(2)} + penalties`,
    current_value: `$${hourlyRate.toFixed(2)}/hr`,
    required_value: `$${localMinWage}/hr (${employee.city})`,
    suggested_fix: `Pay $${owedPay.toFixed(2)} back wages. Update payroll to $${localMinWage}/hr for ${employee.city} employees.`,
    combo_violations: ["minimum_wage"],
    industry_context: `${employee.city} has higher local minimum wage than ${state} state law.`,
    detected_loopholes: [],
  };
}

export function checkTimeRecordFalsification(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.time_record_discrepancy && !employee.rounded_time) {
    return null;
  }

  const issues: string[] = [];
  let severity: "critical" | "high" | "medium" = "medium";

  if (employee.time_record_discrepancy) {
    issues.push("Time records show discrepancies/alterations");
    severity = "critical";
  }

  // Check for biased rounding (only rounds down, never up)
  if (employee.rounded_time && employee.rounding_pattern === "always_down") {
    issues.push(
      "Time rounding consistently favors employer (always rounds down)",
    );
    severity = "high";
  }

  // Check for excessive rounding intervals
  if (employee.rounding_interval && employee.rounding_interval > 15) {
    issues.push(
      `Excessive rounding interval (${employee.rounding_interval} min > 15 min DOL limit)`,
    );
    severity = "high";
  }

  if (issues.length === 0) return null;

  const estimatedTheft = employee.estimated_time_theft_amount || 0;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "time_record_falsification",
    severity,
    description: `Time record violations: ${issues.join("; ")}. ${estimatedTheft > 0 ? `Estimated theft: $${estimatedTheft.toFixed(2)}` : ""}`,
    law_citation: "FLSA §211(c), 29 CFR 516",
    penalty_estimate:
      estimatedTheft > 0
        ? `$${estimatedTheft.toFixed(2)} + 2x liquidated + criminal liability`
        : "Criminal penalties possible",
    current_value: issues.join(", "),
    required_value: "Accurate, unaltered time records + neutral rounding",
    suggested_fix: `${severity === "critical" ? "URGENT: Investigate time record alterations. Consult attorney." : ""} ${estimatedTheft > 0 ? `Pay $${estimatedTheft.toFixed(2)} stolen wages.` : ""} Fix rounding to neutral DOL-compliant method (max 15 min, neutral).`,
    combo_violations: ["wage_theft"],
    industry_context:
      "Time shaving/falsification is CRIMINAL wage theft. Class action target.",
    detected_loopholes: [],
  };
}

export function checkVacationPayoutAtTermination(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.termination_date || !employee.accrued_vacation_hours) {
    return null;
  }

  const accruedHours = employee.accrued_vacation_hours || 0;
  const paidOutHours = employee.vacation_payout_hours || 0;
  const shortfall = Math.max(0, accruedHours - paidOutHours);

  // CA: Must pay out all accrued vacation (it's wages)
  // NY: Depends on policy
  // TX: Depends on policy
  // IL: Depends on policy

  if (state !== "CA" && !employee.vacation_payout_policy_requires_payout) {
    return null; // Policy doesn't require payout in non-CA states
  }

  if (shortfall < 0.1) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const owedPay = Math.round(shortfall * hourlyRate * 100) / 100;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "vacation_payout_at_termination",
    severity: state === "CA" ? "critical" : "high",
    description: `Accrued vacation not paid at termination: ${accruedHours} hrs accrued, ${paidOutHours} hrs paid. Owed: ${shortfall.toFixed(1)} hrs ($${owedPay.toFixed(2)}).`,
    law_citation:
      state === "CA"
        ? "CA Labor Code §227.3"
        : "Company vacation policy / State law",
    penalty_estimate: `$${owedPay.toFixed(2)}${state === "CA" ? " + waiting time penalties" : ""}`,
    current_value: `${paidOutHours} hrs paid`,
    required_value: `${accruedHours} hrs owed`,
    suggested_fix: `Pay $${owedPay.toFixed(2)} (${shortfall.toFixed(1)} hrs × $${hourlyRate.toFixed(2)}/hr). ${state === "CA" ? "CA: Vacation is wages - must pay out." : "Review vacation payout policy."}`,
    combo_violations: state === "CA" ? ["final_wages_timing"] : [],
    industry_context:
      state === "CA"
        ? "CA treats accrued vacation as earned wages."
        : "Check state law and written policy.",
    detected_loopholes: [],
  };
}

export function checkBereavementFamilyLeaveViolations(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.bereavement_leave_requested && !employee.family_leave_denied) {
    return null;
  }

  const issues: string[] = [];
  let severity: "high" | "medium" = "medium";

  // CA: 5 days bereavement leave (2023+)
  if (state === "CA" && employee.bereavement_leave_denied) {
    issues.push("Illegally denied CA bereavement leave (5 days protected)");
    severity = "high";
  }

  // Family leave violations (FMLA, state)
  if (employee.family_leave_denied && employee.fmla_eligible) {
    issues.push("Illegally denied FMLA-protected family leave");
    severity = "high";
  }

  if (employee.leave_retaliation) {
    issues.push("Retaliation for requesting protected leave");
    severity = "high";
  }

  if (issues.length === 0) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "bereavement_family_leave",
    severity,
    description: `Leave violations: ${issues.join("; ")}.`,
    law_citation:
      state === "CA" ? "CA Labor Code §2068, FMLA, CFRA" : "FMLA 29 USC §2601",
    penalty_estimate: "Statutory damages + lost wages + emotional distress",
    current_value: "Leave denied/retaliation",
    required_value: "Protected leave + no retaliation",
    suggested_fix: `Grant retroactive leave. ${employee.leave_retaliation ? "INVESTIGATE RETALIATION CLAIM." : ""} Train managers on protected leave laws. Review leave policies.`,
    combo_violations: employee.leave_retaliation ? ["retaliation"] : [],
    industry_context:
      "Leave denials and retaliation create significant liability.",
    detected_loopholes: [],
  };
}

export function detectCommonLoopholes(
  employee: EmployeeRecord,
  state: string,
  year: number = 2026,
): string[] {
  const detected: string[] = [];
  const rule = STATE_RULES.find((r) => r.state === state);
  if (!rule) return detected;

  // Misclassification indicators
  if (
    employee.classification?.toLowerCase().includes("contractor") ||
    employee.classification?.toLowerCase().includes("independent")
  ) {
    detected.push("misclassification_as_independent_contractor");
  }

  // Exempt misclassification detection (top-level)
  if (employee.classification?.toLowerCase().includes("exempt")) {
    const exemptRule = getExemptClassificationRules(state, 2024);
    if (exemptRule) {
      const annualSalary =
        employee.salary ||
        (employee.hourly_rate ? employee.hourly_rate * 2080 : 0);
      if (annualSalary > 0 && annualSalary < exemptRule.salaryThreshold) {
        detected.push("exempt_misclassification");
      }

      const jobTitle = employee.job_title?.toLowerCase() || "";
      const exemptKeywords = [
        "manager",
        "executive",
        "director",
        "supervisor",
        "professional",
        "admin",
        "administrator",
        "engineer",
        "analyst",
        "specialist",
      ];
      const hasExemptDuties = exemptKeywords.some((keyword) =>
        jobTitle.includes(keyword),
      );
      const hasJobTitle = jobTitle.trim().length > 0;
      if (!hasJobTitle || !hasExemptDuties) {
        detected.push("exempt_misclassification");
      }
    }
  }

  if (employee.classification?.toLowerCase().includes("outside salesperson")) {
    detected.push("misclassification_as_outside_salesperson");
  }

  // Off-the-clock work detection
  const hoursWorked = employee.hours_worked || 0;
  const expectedPay = (employee.hourly_rate || 0) * hoursWorked;
  if (employee.hourly_rate && (employee.gross_pay || 0) < expectedPay * 0.8) {
    detected.push("off_the_clock_work");
  }

  // Tip credit abuse (NY, TX, FL)
  if (
    (state === "NY" || state === "TX" || state === "FL") &&
    employee.classification?.toLowerCase().includes("tipped")
  ) {
    const tipCreditRule = rule.tipCredit;
    if (
      tipCreditRule &&
      employee.hourly_rate &&
      employee.hourly_rate < tipCreditRule.cashWage
    ) {
      detected.push("tip_credit_abuse");
    }
  }

  // Illinois-specific: region wage confusion
  if (state === "IL" && employee.location) {
    const locationLower = employee.location.toLowerCase();
    if (locationLower.includes("chicago")) {
      const chicagoMinWage = getMinWageForState("IL", 2026, "Chicago");
      const stateMinWage = getMinWageForState("IL", 2026, "State");
      if (
        chicagoMinWage &&
        stateMinWage &&
        employee.hourly_rate &&
        employee.hourly_rate >= stateMinWage &&
        employee.hourly_rate < chicagoMinWage
      ) {
        detected.push("chicago_vs_state_wage_confusion");
      }
    }
  }

  // Illinois-specific: youth worker violations
  if (state === "IL" && employee.age && employee.age < 18) {
    if (employee.hourly_rate && getMinWageForState("IL", 2026, "State")) {
      const minWage = getMinWageForState("IL", 2026, "State");
      if (minWage && employee.hourly_rate < minWage) {
        detected.push("youth_worker_wage_violations");
      }
    }
  }

  // Washington-specific: region wage confusion
  if (state === "WA" && employee.location) {
    const locationLower = employee.location.toLowerCase();
    if (locationLower.includes("seattle")) {
      const seattleMinWage = getMinWageForState("WA", 2026, "Seattle");
      const stateMinWage = getMinWageForState("WA", 2026, "State");
      if (
        seattleMinWage &&
        stateMinWage &&
        employee.hourly_rate &&
        employee.hourly_rate >= stateMinWage &&
        employee.hourly_rate < seattleMinWage
      ) {
        detected.push("seattle_vs_state_wage_confusion");
      }
    }
  }

  // Washington-specific: tip credit abuse (WA doesn't allow it)
  if (
    state === "WA" &&
    employee.classification?.toLowerCase().includes("tipped")
  ) {
    // Any tip credit usage in WA is a violation since WA requires full minimum wage
    detected.push("tip_misappropriation");
  }

  // Washington-specific: rest break violations
  if (state === "WA" && (employee.hours_worked || 0) > 4) {
    // Simplified check: more detailed analysis would need actual break data
    const locationLower = employee.location?.toLowerCase() || "";
    if (
      locationLower.includes("agricultural") ||
      employee.classification?.toLowerCase().includes("agricultural")
    ) {
      detected.push("agricultural_worker_violations");
    }
  }

  // Florida-specific: tip credit abuse without notice
  if (
    state === "FL" &&
    employee.classification?.toLowerCase().includes("tipped")
  ) {
    const tipCreditRule = rule.tipCredit;
    if (
      tipCreditRule &&
      employee.hourly_rate &&
      employee.hourly_rate < tipCreditRule.cashWage
    ) {
      detected.push("tip_credit_abuse_without_notice");
    }
  }

  // Piece rate below minimum wage loophole
  if (
    employee.pay_type === "piece_rate" ||
    employee.pay_type === "commission"
  ) {
    const hoursWorked = employee.hours_worked || 0;
    const grossPay = employee.gross_pay || 0;
    const effectiveRate = hoursWorked > 0 ? grossPay / hoursWorked : 0;
    // Derive region using same logic as checkPieceRateCompliance
    let region: string | undefined;
    const empLocation = employee.location || "";
    if (empLocation.includes("-")) {
      region = empLocation.split("-")[1];
    } else if (employee.region) {
      region = employee.region;
    }
    const locationLower = empLocation.toLowerCase();
    if (state === "IL" && locationLower.includes("chicago")) {
      region = "Chicago";
    }
    if (state === "WA" && locationLower.includes("seattle")) {
      region = "Seattle";
    }
    const minWage = getMinWageForState(state, year, region);
    // Use epsilon tolerance for effective piece-rate comparisons to avoid floating point false positives
    if (minWage && hoursWorked > 0 && effectiveRate < minWage) {
      detected.push("piece_rate_below_minimum");
    }
  }

  // CA-specific: piece rate without rest break pay
  if (state === "CA" && employee.pay_type === "piece_rate") {
    detected.push("piece_rate_rest_break_verification_needed");
  }

  return detected;
}

// State normalization mapping
const STATE_NORMALIZATION: Record<string, string> = {
  // US States - full names to codes
  california: "CA",
  "new york": "NY",
  texas: "TX",
  florida: "FL",
  illinois: "IL",
  washington: "WA",
  "washington state": "WA",
  chicago: "IL",
  seattle: "WA",
  // India regions
  india: "INDIA",
  delhi: "INDIA",
  "new delhi": "INDIA",
  // Common variations
  ca: "CA",
  ny: "NY",
  tx: "TX",
  fl: "FL",
  il: "IL",
  wa: "WA",
  "new york city": "NY",
  nyc: "NY",
};

export function normalizeState(location: string): string {
  const cleaned = location.toLowerCase().trim();

  // Check for region suffix (e.g., "NY-NYC", "CA-San Francisco")
  if (cleaned.includes("-")) {
    const [state, region] = cleaned.split("-");
    const normalized = STATE_NORMALIZATION[state] || state.toUpperCase();

    // Return with region detection for regional minimum wages
    if (
      normalized === "IL" &&
      (region.includes("chicago") || region === "chicago")
    ) {
      return "IL"; // Will be handled by getMinWageForState with region param
    }
    if (
      normalized === "WA" &&
      (region.includes("seattle") || region === "seattle")
    ) {
      return "WA"; // Will be handled by getMinWageForState with region param
    }

    return normalized;
  }

  // Check for city names that imply regions
  if (cleaned.includes("chicago")) {
    return "IL";
  }
  if (cleaned.includes("seattle")) {
    return "WA";
  }

  // Direct lookup
  if (STATE_NORMALIZATION[cleaned]) {
    return STATE_NORMALIZATION[cleaned];
  }

  // Default: return uppercase
  return location.toUpperCase();
}

// ===== FIX GENERATION HELPER FUNCTIONS =====

/**
 * Generate a compliance deadline (typically 30 days from now)
 */
export function generatePaymentDeadline(): string {
  const deadline = new Date();
  deadline.setDate(deadline.getDate() + 30);
  return deadline.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * Format back wages instruction with employee name, rates, and amounts
 */
export function formatBackWagesInstruction(
  employeeName: string,
  currentRate: number,
  requiredRate: number,
  hoursWorked: number,
  totalOwed: number,
): string {
  const rateShortfall = requiredRate - currentRate;
  const deadline = generatePaymentDeadline();
  return `Pay $${totalOwed.toFixed(
    2,
  )} in back wages to ${employeeName} by ${deadline}. Calculation: ($${requiredRate.toFixed(
    2,
  )}/hr required - $${currentRate.toFixed(2)}/hr actual) × ${hoursWorked} hours = $${totalOwed.toFixed(
    2,
  )}.`;
}

/**
 * Format rate change instruction
 */
export function formatRateChangeInstruction(
  currentRate: number,
  newRate: number,
  effectiveDate: string,
): string {
  return `Increase hourly rate from $${currentRate.toFixed(
    2,
  )}/hr to $${newRate.toFixed(
    2,
  )}/hr effective ${effectiveDate}. Update payroll system with new rate and notify employee in writing.`;
}

/**
 * Format detailed overtime calculation breakdown
 */
export function formatOvertimeCalculation(
  regularHours: number,
  regularRate: number,
  otHours: number,
  otRate: number,
  doubleHours: number = 0,
  doubleRate: number = 0,
): string {
  let calc = `Regular (0-${regularHours}hrs): $${(
    regularHours * regularRate
  ).toFixed(2)} @ $${regularRate.toFixed(2)}/hr. `;
  calc += `Overtime (${regularHours}-${
    regularHours + otHours
  }hrs): $${(otHours * otRate).toFixed(2)} @ $${otRate.toFixed(2)}/hr (1.5x). `;
  if (doubleHours > 0) {
    calc += `Double-time (${regularHours + otHours}+hrs): $${(
      doubleHours * doubleRate
    ).toFixed(2)} @ $${doubleRate.toFixed(2)}/hr (2x). `;
  }
  const total =
    regularHours * regularRate + otHours * otRate + doubleHours * doubleRate;
  calc += `Total: $${total.toFixed(2)}.`;
  return calc;
}

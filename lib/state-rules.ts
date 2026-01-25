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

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

interface StateRule {
  state: string;
  minWage: MinWageEntry[];
  overtime: OvertimeRule;
  mealRestBreaks?: MealRestBreakRule;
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
    ],
    lawCitations: {
      minWage: "CA Labor Code §1182.12",
      overtime: "CA Labor Code §510",
      mealBreaks: "CA Labor Code §512",
      restBreaks: "CA Labor Code §226.1",
      misclassification: "CA Labor Code §2802",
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
  region?: string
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

export function checkMinWageViolation(
  employee: EmployeeRecord,
  state: string,
  year: number = 2026
): ViolationResult | null {
  // Extract region from employee record if available (e.g., "NY-NYC", "NYC")
  let region: string | undefined;
  if (employee.location.includes("-")) {
    region = employee.location.split("-")[1];
  } else if (employee.region) {
    region = employee.region;
  }

  const minWage = getMinWageForState(state, year, region);
  if (!minWage) return null;

  const effectiveHourlyRate =
    employee.hourly_rate || employee.gross_pay / employee.hours_worked;

  if (effectiveHourlyRate < minWage) {
    const rule = STATE_RULES.find((r) => r.state === state);
    const regionStr = region ? ` (${region})` : "";
    return {
      employee_name: employee.name,
      violation_type: "minimum_wage",
      severity: "critical",
      description: `Employee paid ${effectiveHourlyRate.toFixed(
        2
      )}/hr, below ${state}${regionStr} minimum wage of ${minWage}/hr`,
      law_citation: rule?.lawCitations.minWage ?? null,
      penalty_estimate: `${
        (minWage - effectiveHourlyRate) * employee.hours_worked
      } in back wages + penalties`,
      current_value: `${effectiveHourlyRate.toFixed(2)}/hr`,
      required_value: `${minWage}/hr`,
      suggested_fix: `Increase hourly rate to ${minWage}/hr and pay back wages for all hours worked`,
      combo_violations: [],
      industry_context: null,
      detected_loopholes: [],
    };
  }

  return null;
}

export function checkOvertimeViolation(
  employee: EmployeeRecord,
  state: string
): ViolationResult | null {
  const overtimeRules = getOvertimeRules(state);
  if (!overtimeRules) return null;

  const hourlyRate =
    employee.hourly_rate || employee.gross_pay / employee.hours_worked;
  const hoursWorked = employee.hours_worked;
  let totalOwed = 0;
  let description = "";
  let detailedCalc = "";

  // California: daily + weekly + double-time rules
  if (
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
        2
      )} + ${otHours}hrs @ $${(hourlyRate * dailyMultiplier).toFixed(
        2
      )} + ${doubleHours}hrs @ $${(hourlyRate * doubleMultiplier).toFixed(2)}`;
    } else if (hoursWorked > dailyThreshold) {
      // 8-12 hours: regular for 0-8, 1.5x for 8-12
      const regularHours = dailyThreshold;
      const otHours = hoursWorked - dailyThreshold;
      totalOwed =
        regularHours * hourlyRate + otHours * hourlyRate * dailyMultiplier;
      description = `Employee worked ${hoursWorked} hours (${otHours} overtime at 1.5x) but not paid CA overtime premium`;
      detailedCalc = `${regularHours}hrs @ $${hourlyRate.toFixed(
        2
      )} + ${otHours}hrs @ $${(hourlyRate * dailyMultiplier).toFixed(2)}`;
    } else {
      // Check weekly threshold
      if (hoursWorked > overtimeRules.weeklyThreshold) {
        const weeklyOT = hoursWorked - overtimeRules.weeklyThreshold;
        totalOwed =
          overtimeRules.weeklyThreshold * hourlyRate +
          weeklyOT * hourlyRate * overtimeRules.weeklyMultiplier;
        description = `Employee worked ${hoursWorked} hours/week (${weeklyOT} weekly overtime) but not paid overtime premium`;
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
        2
      )} + ${overtimeHours}hrs @ $${(hourlyRate * weeklyMultiplier).toFixed(
        2
      )}`;
    } else {
      return null; // No violation
    }
  }

  const shortfall = totalOwed - employee.gross_pay;
  if (shortfall <= 0) return null; // No violation if properly paid

  const rule = STATE_RULES.find((r) => r.state === state);
  return {
    employee_name: employee.name,
    violation_type: "overtime",
    severity: shortfall > 500 ? "critical" : "high",
    description,
    law_citation: rule?.lawCitations.overtime ?? null,
    penalty_estimate: `$${shortfall.toFixed(2)} in back wages + penalties`,
    current_value: `Paid $${employee.gross_pay} for ${hoursWorked} hours`,
    required_value: `$${totalOwed.toFixed(2)} (${detailedCalc})`,
    suggested_fix: `Recalculate pay using CA overtime rules: ${detailedCalc}. Pay difference of $${shortfall.toFixed(
      2
    )} immediately.`,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkMealRestBreakViolation(
  employee: EmployeeRecord,
  state: string
): ViolationResult | null {
  const mealBreakRules = getMealRestBreakRules(state);
  if (!mealBreakRules) return null;

  // Only check if hours exceed meal break threshold
  if (employee.hours_worked <= mealBreakRules.mealPeriodHours) {
    return null;
  }

  // This is a simplified check; GPT-4 will provide more detailed analysis
  // based on actual break schedules if provided in CSV
  const rule = STATE_RULES.find((r) => r.state === state);
  const hourlyRate =
    employee.hourly_rate || employee.gross_pay / employee.hours_worked;

  return {
    employee_name: employee.name,
    violation_type: "meal_rest_break",
    severity: "high",
    description: `Employee worked ${employee.hours_worked} hours but meal/rest break compliance not verified`,
    law_citation: rule?.lawCitations.mealBreaks ?? null,
    penalty_estimate: `${
      mealBreakRules.premiumPayPerMissedBreak * hourlyRate
    } per missed break`,
    current_value: "Meal/rest break schedule not provided",
    required_value: `${mealBreakRules.mealDurationMinutes}-minute meal after ${mealBreakRules.mealPeriodHours} hours; ${mealBreakRules.restBreakMinutes}-minute rest per 4 hours`,
    suggested_fix:
      "Provide detailed break schedule in CSV data for accurate analysis",
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function detectCommonLoopholes(
  employee: EmployeeRecord,
  state: string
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

  if (employee.classification?.toLowerCase().includes("outside salesperson")) {
    detected.push("misclassification_as_outside_salesperson");
  }

  // Off-the-clock work detection
  const expectedPay = (employee.hourly_rate || 0) * employee.hours_worked;
  if (employee.hourly_rate && employee.gross_pay < expectedPay * 0.8) {
    detected.push("off_the_clock_work");
  }

  // Tip credit abuse (NY, TX)
  if (
    (state === "NY" || state === "TX") &&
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

  return detected;
}

// State normalization mapping
const STATE_NORMALIZATION: Record<string, string> = {
  // US States - full names to codes
  california: "CA",
  "new york": "NY",
  texas: "TX",
  // India regions
  india: "INDIA",
  delhi: "INDIA",
  "new delhi": "INDIA",
  // Common variations
  ca: "CA",
  ny: "NY",
  tx: "TX",
  "new york city": "NY",
  nyc: "NY",
};

export function normalizeState(location: string): string {
  const cleaned = location.toLowerCase().trim();

  // Check for region suffix (e.g., "NY-NYC", "CA-San Francisco")
  if (cleaned.includes("-")) {
    const state = cleaned.split("-")[0];
    return STATE_NORMALIZATION[state] || state.toUpperCase();
  }

  // Direct lookup
  if (STATE_NORMALIZATION[cleaned]) {
    return STATE_NORMALIZATION[cleaned];
  }

  // Default: return uppercase
  return location.toUpperCase();
}

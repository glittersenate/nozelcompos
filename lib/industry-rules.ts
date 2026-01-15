interface IndustryRule {
  industry: string;
  states: string[];
  exemptionThresholds?: Record<string, number>;
  specialOvertimeRules?: string;
  commonViolations: string[];
  redFlags: string[];
  regulatoryBodies: string[];
}

export const INDUSTRY_RULES: IndustryRule[] = [
  {
    industry: "retail",
    states: ["CA", "NY", "TX"],
    commonViolations: [
      "meal_break_violations",
      "split_shift_underpayment",
      "on_call_pay_violations",
      "wage_theft_via_register_shortages",
      "tip_pooling_abuse",
    ],
    redFlags: [
      "Scheduled shifts under 5 hours (CA meal break threshold)",
      "Multiple short shifts per week (split shift pattern)",
      "On-call time not paid",
      "Tip pooling with managers or owners",
      "Register shortages deducted from pay",
    ],
    regulatoryBodies: ["CA DLSE", "NY DOL", "TX TWC"],
  },
  {
    industry: "tech",
    states: ["CA", "NY", "TX"],
    exemptionThresholds: {
      CA: 58240, // 2024 threshold
      NY: 65000, // Estimated higher threshold
      TX: 40560, // Federal threshold
    },
    commonViolations: [
      "misclassification_as_exempt",
      "misclassification_as_independent_contractor",
      "off_the_clock_work",
      "stock_options_as_wages",
    ],
    redFlags: [
      "Salaried employee below exemption threshold",
      "Job title 'manager' without managerial duties",
      "Stock options counted as part of compensation",
      "Expected to work evenings/weekends without overtime",
      "Classified as 1099 contractor with employer control",
    ],
    regulatoryBodies: ["CA DLSE", "NY DOL", "TX TWC"],
  },
  {
    industry: "healthcare",
    states: ["CA", "NY", "TX"],
    specialOvertimeRules:
      "CA: Mandatory overtime limits may apply; NY: Shift differentials required",
    commonViolations: [
      "meal_break_violations_in_high_acuity_settings",
      "unpaid_on_call_time",
      "shift_differential_underpayment",
      "mandatory_overtime_abuse",
    ],
    redFlags: [
      "On-call time not compensated",
      "Meal breaks skipped due to patient care (no premium pay)",
      "Shift differentials not applied correctly",
      "Mandatory overtime without proper compensation",
      "Hazard pay not provided for exposure",
    ],
    regulatoryBodies: ["CA DLSE", "NY DOL", "TX TWC"],
  },
  {
    industry: "hospitality",
    states: ["CA", "NY", "TX"],
    exemptionThresholds: {
      CA: 58240,
      NY: 65000,
      TX: 40560,
    },
    commonViolations: [
      "tip_credit_abuse",
      "tip_pooling_with_managers",
      "wage_theft_via_walk_outs",
      "off_the_clock_pre_shift_setup",
      "alternative_workweek_abuse",
    ],
    redFlags: [
      "Tipped employees paid below tip credit minimum",
      "Tips pooled with managers or owners",
      "Walk-outs or breakage deducted from pay",
      "Pre-shift setup or post-shift closing not paid",
      "4×10 or 3×12 schedules without proper election (CA)",
    ],
    regulatoryBodies: ["CA DLSE", "NY DOL", "TX TWC"],
  },
  {
    industry: "agriculture",
    states: ["CA", "NY", "TX"],
    specialOvertimeRules:
      "NY: 56 hours/week phase-in for farm workers; CA: 8-hour daily threshold applies",
    commonViolations: [
      "overtime_threshold_violations",
      "housing_deduction_abuse",
      "piece_rate_miscalculation",
      "wage_theft_via_cash_only_payments",
    ],
    redFlags: [
      "Farm workers paid below overtime threshold",
      "Housing costs deducted from wages",
      "Piece-rate pay not calculated correctly",
      "Cash-only payments with no documentation",
      "No written contracts or wage agreements",
    ],
    regulatoryBodies: ["CA DLSE", "NY DOL", "TX TWC"],
  },
];

export function getIndustryContext(industry: string, state: string): string {
  const rule = INDUSTRY_RULES.find(
    (r) =>
      r.industry.toLowerCase() === industry?.toLowerCase() &&
      r.states.includes(state)
  );

  if (!rule) return "";

  return `${industry} workers in ${state} are subject to specific compliance requirements. Common violations in this industry include: ${rule.commonViolations.join(
    ", "
  )}. ${
    rule.specialOvertimeRules
      ? `Special rules: ${rule.specialOvertimeRules}`
      : ""
  }`;
}

export function getIndustryRedFlags(industry: string): string[] {
  const rule = INDUSTRY_RULES.find(
    (r) => r.industry.toLowerCase() === industry?.toLowerCase()
  );
  return rule?.redFlags ?? [];
}

export function getExemptionThreshold(
  industry: string,
  state: string,
  year: number
): number | null {
  const rule = INDUSTRY_RULES.find(
    (r) => r.industry.toLowerCase() === industry?.toLowerCase()
  );
  return rule?.exemptionThresholds?.[state] ?? null;
}

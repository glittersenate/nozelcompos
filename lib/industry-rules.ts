import { SupportedState } from "./compliance/types";
import { getExemptClassificationRules } from "./compliance/shared/citations";

interface IndustryRule {
  industry: string;
  wageOrder: number;
  specialOvertimeRules?: string;
  commonViolations: string[];
  redFlags: string[];
  regulatoryBodies: Record<SupportedState, string[]>;
}

export const INDUSTRY_RULES: IndustryRule[] = [
  {
    industry: "retail",
    wageOrder: 7,
    commonViolations: [
      "meal_break_violations",
      "split_shift_underpayment",
      "on_call_pay_violations",
      "wage_theft_via_register_shortages",
      "tip_pooling_abuse",
      "reporting_time_pay_violations",
      "split_shift_premium_violations",
    ],
    redFlags: [
      "Scheduled shifts under 5 hours (CA meal break threshold)",
      "Multiple short shifts per week (split shift pattern)",
      "On-call time not paid",
      "Tip pooling with managers or owners",
      "Register shortages deducted from pay",
    ],
    regulatoryBodies: {
      CA: ["CA DLSE", "CA DIR", "IWC"],
      NY: ["NY DOL"],
      OH: ["Ohio Dept. of Commerce"],
      PA: ["PA Dept. of Labor & Industry"],
    },
  },
  {
    industry: "tech",
    wageOrder: 4,
    commonViolations: [
      "misclassification_as_exempt",
      "misclassification_as_independent_contractor",
      "off_the_clock_work",
      "stock_options_as_wages",
      "computer_professional_exemption_misuse",
    ],
    redFlags: [
      "Salaried employee below exemption threshold",
      "Job title 'manager' without managerial duties",
      "Stock options counted as part of compensation",
      "Expected to work evenings/weekends without overtime",
      "Classified as 1099 contractor with employer control",
    ],
    regulatoryBodies: {
      CA: ["CA DLSE", "CA DIR", "IWC"],
      NY: ["NY DOL"],
      OH: ["Ohio Dept. of Commerce"],
      PA: ["PA Dept. of Labor & Industry"],
    },
  },
  {
    industry: "healthcare",
    wageOrder: 4,
    specialOvertimeRules:
      "CA: Mandatory overtime limits apply per CA Health & Safety Code §1276.4",
    commonViolations: [
      "meal_break_violations_in_high_acuity_settings",
      "unpaid_on_call_time",
      "shift_differential_underpayment",
      "mandatory_overtime_abuse",
      "mandatory_overtime_limits",
      "alternative_workweek_violations",
    ],
    redFlags: [
      "On-call time not compensated",
      "Meal breaks skipped due to patient care (no premium pay)",
      "Shift differentials not applied correctly",
      "Mandatory overtime without proper compensation",
      "Hazard pay not provided for exposure",
    ],
    regulatoryBodies: {
      CA: ["CA DLSE", "CA DIR", "IWC"],
      NY: ["NY DOL"],
      OH: ["Ohio Dept. of Commerce"],
      PA: ["PA Dept. of Labor & Industry"],
    },
  },
  {
    industry: "hospitality",
    wageOrder: 5,
    commonViolations: [
      "tip_credit_abuse",
      "tip_pooling_with_managers",
      "wage_theft_via_walk_outs",
      "off_the_clock_pre_shift_setup",
      "alternative_workweek_abuse",
      "spread_of_hours_violations",
      "on_duty_meal_period_agreement_violations",
    ],
    redFlags: [
      "Tipped employees paid below tip credit minimum",
      "Tips pooled with managers or owners",
      "Walk-outs or breakage deducted from pay",
      "Pre-shift setup or post-shift closing not paid",
      "4×10 or 3×12 schedules without proper election (CA)",
    ],
    regulatoryBodies: {
      CA: ["CA DLSE", "CA DIR", "IWC"],
      NY: ["NY DOL"],
      OH: ["Ohio Dept. of Commerce"],
      PA: ["PA Dept. of Labor & Industry"],
    },
  },
  {
    industry: "agriculture",
    wageOrder: 14,
    specialOvertimeRules:
      "CA: 8-hour daily overtime threshold applies per CA Labor Code §554",
    commonViolations: [
      "overtime_threshold_violations",
      "housing_deduction_abuse",
      "piece_rate_miscalculation",
      "wage_theft_via_cash_only_payments",
      "piece_rate_rest_break_violations",
      "agricultural_overtime_thresholds",
    ],
    redFlags: [
      "Farm workers paid below overtime threshold",
      "Housing costs deducted from wages",
      "Piece-rate pay not calculated correctly",
      "Cash-only payments with no documentation",
      "No written contracts or wage agreements",
    ],
    regulatoryBodies: {
      CA: ["CA DLSE", "CA DIR", "IWC"],
      NY: ["NY DOL"],
      OH: ["Ohio Dept. of Commerce"],
      PA: ["PA Dept. of Labor & Industry"],
    },
  },
  {
    industry: "domestic_workers",
    wageOrder: 15,
    commonViolations: [
      "overtime_threshold_violations",
      "meal_rest_break_violations",
      "minimum_wage_violations",
      "live_in_employee_overtime_exemption_abuse",
    ],
    redFlags: [
      "Live-in domestic workers denied overtime",
      "Meal/rest breaks not provided",
      "Paid below CA minimum wage",
      "No written employment agreement",
    ],
    regulatoryBodies: {
      CA: ["CA DLSE", "CA DIR", "IWC"],
      NY: ["NY DOL"],
      OH: ["Ohio Dept. of Commerce"],
      PA: ["PA Dept. of Labor & Industry"],
    },
  },
  {
    industry: "construction",
    wageOrder: 16,
    commonViolations: [
      "prevailing_wage_violations",
      "off_the_clock_work",
      "misclassification_as_independent_contractor",
      "meal_rest_break_violations",
    ],
    redFlags: [
      "Workers classified as 1099 with employer control",
      "Prevailing wage not paid on public works",
      "Pre-shift safety meetings not compensated",
      "Travel time between job sites unpaid",
    ],
    regulatoryBodies: {
      CA: ["CA DLSE", "CA DIR", "IWC"],
      NY: ["NY DOL"],
      OH: ["Ohio Dept. of Commerce"],
      PA: ["PA Dept. of Labor & Industry"],
    },
  },
  {
    industry: "transportation",
    wageOrder: 9,
    commonViolations: [
      "piece_rate_minimum_wage",
      "piece_rate_rest_break_violations",
      "off_the_clock_work",
      "misclassification_as_independent_contractor",
    ],
    redFlags: [
      "Drivers paid per mile below minimum wage equivalent",
      "Rest breaks not separately compensated for piece-rate drivers",
      "AB5 misclassification of gig drivers",
      "Waiting time between loads unpaid",
    ],
    regulatoryBodies: {
      CA: ["CA DLSE", "CA DIR", "IWC"],
      NY: ["NY DOL"],
      OH: ["Ohio Dept. of Commerce"],
      PA: ["PA Dept. of Labor & Industry"],
    },
  },
];

export function getIndustryContext(industry: string, state: string = "CA"): string {
  const rule = INDUSTRY_RULES.find(
    (r) => r.industry.toLowerCase() === industry?.toLowerCase()
  );

  if (!rule) return "";

  const stateNames: Record<string, string> = {
    CA: "California",
    NY: "New York",
    OH: "Ohio",
    PA: "Pennsylvania",
  };
  const stateName = stateNames[state] || state;

  const specialOvertimeText = rule.specialOvertimeRules && rule.specialOvertimeRules.startsWith(`${state}:`)
    ? rule.specialOvertimeRules
    : rule.specialOvertimeRules && !rule.specialOvertimeRules.includes(":")
    ? rule.specialOvertimeRules
    : "";

  return `${industry} workers in ${stateName} are subject to specific compliance requirements. Common violations in this industry include: ${rule.commonViolations.join(
    ", "
  )}.${
    specialOvertimeText
      ? ` Special rules: ${specialOvertimeText}`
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
  const rule = getExemptClassificationRules(state, year);
  return rule?.salaryThreshold ?? null;
}

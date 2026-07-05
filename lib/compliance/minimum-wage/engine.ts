import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import { getCityMinWage } from "./cities";
import { 
  getMinWageForState, 
  generatePaymentDeadline, 
  CA_RULES,
  STATE_RULES,
  SupportedState
} from "../shared/citations";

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

  // Extract region from employee record if available (e.g., "CA-San Francisco")
  let region: string | undefined;
  const employeeLocation = employee.location || "";
  if (employeeLocation.includes("-")) {
    region = employeeLocation.split("-")[1];
  } else if (employee.region) {
    region = employee.region;
  }

  const minWage = getMinWageForState(state as SupportedState, year, region);
  if (!minWage) return null;

  const effectiveHourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  if (effectiveHourlyRate < minWage) {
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
      law_citation: STATE_RULES[state as SupportedState]?.lawCitations.minWage ?? null,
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

export function checkCityCountyMinimumWageOverrides(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.city && !employee.location) return null;

  // Resolve the city display and search strings
  let cityDisplay = "";
  if (employee.city) {
    cityDisplay = employee.city.trim();
  } else if (employee.location) {
    const delimiter = employee.location.includes(",") ? "," : "-";
    const parts = employee.location.split(delimiter);
    cityDisplay = parts.length > 1 ? parts[1].trim() : parts[0].trim();
  }

  const city = cityDisplay.toLowerCase();
  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  const currentYear = new Date().getFullYear();
  const localMinWage = getCityMinWage(state, city, currentYear);
  if (!localMinWage) return null;

  const shortfall = Math.max(0, localMinWage - hourlyRate);
  if (shortfall < 0.01) return null;

  const owedPay =
    Math.round(shortfall * (employee.hours_worked || 0) * 100) / 100;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "city_county_minimum_wage",
    severity: "critical",
    description: `${cityDisplay} minimum wage ${localMinWage}/hr (${currentYear}) exceeds rate paid ($${hourlyRate.toFixed(2)}/hr). Owed: $${owedPay.toFixed(2)}.`,
    law_citation: `${cityDisplay} Municipal Minimum Wage Ordinance`,
    penalty_estimate: `$${owedPay.toFixed(2)} + penalties`,
    current_value: `$${hourlyRate.toFixed(2)}/hr`,
    required_value: `$${localMinWage}/hr (${cityDisplay})`,
    suggested_fix: `Pay $${owedPay.toFixed(2)} back wages. Update payroll to $${localMinWage}/hr for ${cityDisplay} employees.`,
    combo_violations: ["minimum_wage"],
    industry_context: `${cityDisplay} has higher local minimum wage than ${state} state law.`,
    detected_loopholes: [],
  };
}

export function checkPrevailingWage(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (state !== "CA") return null;
  if (!employee.public_works_project_id) return null;
  if (employee.industry?.toLowerCase() !== "construction") return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "prevailing_wage",
    severity: "critical",
    description: "Prevailing wage compliance requires project-level data. Contact CA DIR for wage rate tables.",
    law_citation: "CA Labor Code §1771",
    penalty_estimate: "Uncalculated: Requires DIR rate tables",
    current_value: `Public works project ID: ${employee.public_works_project_id}`,
    required_value: "DIR prevailing wage rates",
    suggested_fix: `Contact CA DIR or verify prevailing wage rate schedule for project ID ${employee.public_works_project_id}.`,
    combo_violations: [],
    industry_context: "Construction public works require specific prevailing wage filings and rate checks.",
    detected_loopholes: [],
  };
}

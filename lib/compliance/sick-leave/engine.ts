import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import {
  getMinWageForState,
  generatePaymentDeadline,
  SupportedState,
} from "../shared/citations";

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

  const issues: string[] = [];
  let severity: "critical" | "high" | "medium" | "low" = "medium";

  const hoursWorked = employee.hours_worked || 0;
  const expectedAccrual = state === "CA" ? hoursWorked / 30 : 0;

  if (state === "CA") {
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
    law_citation: "CA Labor Code §246",
    penalty_estimate:
      owedPay > 0
        ? `$${owedPay.toFixed(2)} + penalties`
        : "Statutory penalties",
    current_value: `${accrued} hrs accrued, ${denied} denied`,
    required_value: `${expectedAccrual.toFixed(1)} hrs minimum`,
    suggested_fix: `${owedPay > 0 ? `Credit ${shortage.toFixed(1)} sick hours.` : ""} Review PSL policy. Train managers. ${employee.sick_leave_retaliation ? "INVESTIGATE RETALIATION CLAIM." : ""}`,
    combo_violations: employee.sick_leave_retaliation ? ["retaliation"] : [],
    industry_context: "CA requires paid sick leave for all employees.",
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

  if (state === "CA") {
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

  if (
    !employee.domestic_worker_agreement &&
    state === "CA"
  ) {
    issues.push("No written wage/hour agreement");
  }

  if (issues.length === 0) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "domestic_worker_protections",
    severity,
    description: `Domestic worker violations: ${issues.join("; ")}.`,
    law_citation: "CA Wage Order 15",
    penalty_estimate: "OT back wages + penalties",
    current_value: `${hours} hrs, ${employee.live_in_domestic ? "live-in" : "live-out"}`,
    required_value: `OT thresholds + written agreement`,
    suggested_fix: `${issues.join(". ")}. Create written wage agreement. Update payroll for domestic worker OT rules.`,
    combo_violations: severity === "high" ? ["overtime"] : [],
    industry_context: "Domestic workers have special protections in CA.",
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

    if (state === "CA" && hours > 48) {
      issues.push(`CA: Exceeded 48 hour weekly limit for minors`);
      severity = "high";
    }
  }

  if (!employee.work_permit && state === "CA" && age < 18) {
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

export function checkTimeRecordFalsification(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (employee.time_record_falsification_detected) {
    return {
      employee_name: employee.name || "Unknown",
      violation_type: "time_record_falsification",
      severity: "critical",
      description: `Time record falsification detected: ${employee.time_record_falsification_reason || "unknown reason"}.`,
      law_citation: state === "CA" ? "CA Labor Code §226, §1174" : "FLSA recordkeeping requirements",
      penalty_estimate: "Severe statutory fines + class action risk",
      current_value: "Falsified records reported",
      required_value: "Accurate, contemporaneous time records",
      suggested_fix: "URGENT: Cease time shaving immediately. Conduct comprehensive audit of timesheets.",
      combo_violations: [],
      industry_context: "Extremely severe. Can trigger criminal liability.",
      detected_loopholes: [],
    };
  }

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
    law_citation: state === "CA" ? "CA Labor Code §226, §1174" : "FLSA §211(c), 29 CFR 516",
    penalty_estimate:
      estimatedTheft > 0
        ? `$${estimatedTheft.toFixed(2)} + 2x liquidated + criminal liability`
        : "Criminal penalties possible",
    current_value: issues.join(", "),
    required_value: "Accurate, unaltered time records + neutral rounding",
    suggested_fix: `${severity === "critical" ? "URGENT: Investigate time record alterations. Consult attorney." : ""} ${estimatedTheft > 0 ? `Pay $${estimatedTheft.toFixed(2)} stolen wages.` : ""} Fix rounding to neutral DOL-compliant method (max 15 min, neutral).`,
    combo_violations: ["wage_theft"],
    industry_context: "Time shaving/falsification is CRIMINAL wage theft. Class action target.",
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

  if (state === "CA" && employee.bereavement_leave_denied) {
    issues.push("Illegally denied CA bereavement leave (5 days protected)");
    severity = "high";
  }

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
    law_citation: "CA Labor Code §2068, FMLA, CFRA",
    penalty_estimate: "Statutory damages + lost wages + emotional distress",
    current_value: "Leave denied/retaliation",
    required_value: "Protected leave + no retaliation",
    suggested_fix: `Grant retroactive leave. ${employee.leave_retaliation ? "INVESTIGATE RETALIATION CLAIM." : ""} Train managers on protected leave laws. Review leave policies.`,
    combo_violations: employee.leave_retaliation ? ["retaliation"] : [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkHazardPayCompliance(
  employee: EmployeeRecord,
  state: string,
  year: number = 2026,
): ViolationResult | null {
  if (!employee.hazardous_exposure) {
    return null;
  }

  const hazardPay = employee.hazard_pay || 0;
  if (hazardPay > 0) {
    return null;
  }

  const minWage = getMinWageForState(state as SupportedState, year) || (state === "CA" ? 16.90 : 7.25);
  const shiftCount = employee.work_schedule?.length || 0;

  if (shiftCount === 0) {
    return {
      employee_name: employee.name || "Unknown",
      violation_type: "hazard_pay",
      severity: "high",
      description: `Employee had hazardous exposure but did not receive hazard pay premium. Cannot calculate exact penalties without shift-count or work schedule data.`,
      law_citation: state === "CA" ? "CA Labor Code §200" : "State wage/hour framing",
      penalty_estimate: "Pending shift-count / work schedule data for calculation",
      current_value: "$0.00 paid, shift-count missing",
      required_value: `$${minWage.toFixed(2)} premium per shift`,
      suggested_fix: `Provide work schedule to verify number of shifts with hazardous exposure. Pay $${minWage.toFixed(2)} premium per affected shift per ${state === "CA" ? "CA Labor Code §200" : "state wage/hour laws"}.`,
      combo_violations: [],
      industry_context: state === "CA"
        ? "California Labor Code §200 framing defines wages to include all amounts for labor performed, including hazard pay premiums for shifts with hazardous exposure."
        : "State laws defining wages often encompass hazard pay premiums for shifts with hazardous exposure.",
      detected_loopholes: [],
    };
  }

  const owedPay = Math.round(minWage * shiftCount * 100) / 100;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "hazard_pay",
    severity: "high",
    description: `Employee had hazardous exposure but did not receive hazard pay premium of $${minWage.toFixed(2)} per shift.`,
    law_citation: state === "CA" ? "CA Labor Code §200" : "State wage/hour framing",
    penalty_estimate: `$${owedPay.toFixed(2)} in hazard pay premium`,
    current_value: `$0.00 paid for ${shiftCount} shifts`,
    required_value: `$${minWage.toFixed(2)} per shift premium rate`,
    suggested_fix: `Provide hazard pay premium at $${minWage.toFixed(2)} per shift rate. Total owed: $${owedPay.toFixed(2)} for ${shiftCount} shifts worked.`,
    combo_violations: [],
    industry_context: state === "CA"
      ? "California Labor Code §200 framing defines wages to include all amounts for labor performed, including hazard pay premiums for shifts with hazardous exposure."
      : "State laws defining wages often encompass hazard pay premiums for shifts with hazardous exposure.",
    detected_loopholes: [],
  };
}


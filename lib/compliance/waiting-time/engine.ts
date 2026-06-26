import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import { calculateWaitingTimePenalty } from "./penalties";

export function checkFinalWagesTiming(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (state !== "CA") return null;

  if (!employee.termination_date || !employee.final_payment_date) {
    return null;
  }

  const termDate = new Date(employee.termination_date);
  const paymentDate = new Date(employee.final_payment_date);
  const daysLate = Math.floor(
    (paymentDate.getTime() - termDate.getTime()) / (1000 * 60 * 60 * 24),
  );

  // Determine maxDays by termination type
  let maxDays = 3;
  if (employee.termination_type === "fired") {
    maxDays = 0; // immediately at termination
  } else if (employee.termination_type === "quit") {
    if (employee.quit_with_notice === true) {
      maxDays = 0; // last day of work (quit with at least 72 hours notice)
    } else {
      maxDays = 3; // within 72 hours
    }
  }

  if (daysLate <= maxDays) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  const { penalty, penaltyDays, dailyWage } = calculateWaitingTimePenalty(
    hourlyRate,
    daysLate,
    maxDays,
  );

  const lawSection = employee.termination_type === "fired" ? "201" : "202";

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "final_wages_timing",
    severity: "critical",
    description: `Final wages paid ${daysLate} day(s) late. CA Labor Code §${lawSection} requires payment ${maxDays === 0 ? 'immediately at termination' : 'within 72 hours'}. Waiting time penalty: $${penalty.toFixed(2)} (${penaltyDays} days × $${dailyWage.toFixed(2)}/day).`,
    law_citation: "CA Labor Code §201, §202, §203",
    penalty_estimate: `$${penalty.toFixed(2)} waiting time penalty (CA Labor Code §203) — up to 30 days at $${dailyWage.toFixed(2)}/day`,
    current_value: `${daysLate} days`,
    required_value: `${maxDays} days`,
    suggested_fix: `1. Pay $${penalty.toFixed(2)} waiting time penalty for termination type: ${employee.termination_type || 'unknown'}. 2. CA Labor Code §${lawSection} requires final wages to be paid ${maxDays === 0 ? 'immediately' : 'within 72 hours'}. 3. Waiting time penalties accumulate daily up to 30 days maximum ($${dailyWage.toFixed(2)}/day). 4. Re-calculate final wage schedules to ensure future compliance.`,
    combo_violations: [],
    industry_context: "CA penalties are automatic and strict",
    detected_loopholes: [],
  };
}

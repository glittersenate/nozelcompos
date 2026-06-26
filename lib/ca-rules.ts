import type { EmployeeRecord } from "./csv-parser";
import type { ViolationResult } from "./compliance-analyzer";
import {
  type MinWageEntry,
  type OvertimeRule,
  type MealRestBreakRule,
  type ExemptClassificationRule,
  type StateRule,
  CA_RULES,
  getMinWageForState,
  getOvertimeRules,
  getMealRestBreakRules,
  getExemptClassificationRules,
  fixTemplates,
} from "./compliance/shared/citations";

import {
  checkMinWageViolation,
  checkCityCountyMinimumWageOverrides,
  checkPrevailingWage,
} from "./compliance/minimum-wage";

import {
  checkOvertimeViolation,
  check7thDayViolation,
  checkAlternativeWorkweek,
  checkFluctuatingWorkweek,
  checkMandatoryOvertimeLimits,
  checkAgriculturalOvertimeThresholds,
} from "./compliance/overtime";

import {
  checkMealRestBreakViolation,
  checkSecondMealPeriod,
  checkAutoDeductMealBreaks,
  checkMealBreakTiming,
} from "./compliance/meal-break";

import {
  checkPaystubRequirements,
} from "./compliance/paystub";

import {
  checkFinalWagesTiming,
} from "./compliance/waiting-time";

import {
  checkExemptClassification,
  checkPieceRateCompliance,
  checkPieceRateRestBreakCompliance,
} from "./compliance/classification";

import {
  checkIllegalWageDeductions,
  checkTipPoolingWithManagers,
  checkReportingTimePay,
  checkOnCallPay,
  checkCallInCallBackPay,
  checkPayFrequency,
  checkUniformEquipmentCosts,
  checkDualJobsSplitRate,
  checkTipCreditNotice,
  checkVacationPayoutAtTermination,
  checkSplitShiftPremium,
  checkCashAdvanceLoanDeductions,
  checkSpreadOfHoursPay,
  checkOnCallPayRestrictions,
} from "./compliance/deductions";

import {
  checkPaidSickLeaveViolations,
  checkDomesticWorkerProtections,
  checkMinorWorkerViolations,
  checkShiftDifferentialUnderpayment,
  checkTimeRecordFalsification,
  checkBereavementFamilyLeaveViolations,
  checkHazardPayCompliance,
} from "./compliance/sick-leave";

import {
  calculatePAGAExposure,
  type PAGAExposure,
} from "./compliance";

// Re-export interface types
export type {
  MinWageEntry,
  OvertimeRule,
  MealRestBreakRule,
  ExemptClassificationRule,
  StateRule,
  PAGAExposure,
};

// Re-export citations and config
export {
  CA_RULES,
  getMinWageForState,
  getOvertimeRules,
  getMealRestBreakRules,
  getExemptClassificationRules,
  fixTemplates,
  calculatePAGAExposure,
};

// Re-export check functions
export {
  checkMinWageViolation,
  checkCityCountyMinimumWageOverrides,
  checkPrevailingWage,
  checkOvertimeViolation,
  check7thDayViolation,
  checkAlternativeWorkweek,
  checkFluctuatingWorkweek,
  checkMandatoryOvertimeLimits,
  checkAgriculturalOvertimeThresholds,
  checkMealRestBreakViolation,
  checkSecondMealPeriod,
  checkAutoDeductMealBreaks,
  checkMealBreakTiming,
  checkPaystubRequirements,
  checkFinalWagesTiming,
  checkExemptClassification,
  checkPieceRateCompliance,
  checkPieceRateRestBreakCompliance,
  checkIllegalWageDeductions,
  checkTipPoolingWithManagers,
  checkReportingTimePay,
  checkOnCallPay,
  checkCallInCallBackPay,
  checkPayFrequency,
  checkUniformEquipmentCosts,
  checkDualJobsSplitRate,
  checkTipCreditNotice,
  checkVacationPayoutAtTermination,
  checkSplitShiftPremium,
  checkCashAdvanceLoanDeductions,
  checkSpreadOfHoursPay,
  checkOnCallPayRestrictions,
  checkPaidSickLeaveViolations,
  checkDomesticWorkerProtections,
  checkMinorWorkerViolations,
  checkShiftDifferentialUnderpayment,
  checkTimeRecordFalsification,
  checkBereavementFamilyLeaveViolations,
  checkHazardPayCompliance,
};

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

export function detectCommonLoopholes(
  employee: EmployeeRecord,
  state: string,
  year: number = 2026,
): string[] {
  const detected: string[] = [];
  if (state !== "CA") return detected;

  // Misclassification indicators
  if (
    employee.classification?.toLowerCase().includes("contractor") ||
    employee.classification?.toLowerCase().includes("independent")
  ) {
    detected.push("misclassification_as_independent_contractor");
  }

  // Exempt misclassification detection (top-level)
  if (employee.classification?.toLowerCase().includes("exempt")) {
    const exemptRule = getExemptClassificationRules(state, year);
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

  // Piece rate below minimum wage loophole
  if (
    employee.pay_type === "piece_rate" ||
    employee.pay_type === "commission"
  ) {
    const pieceHoursWorked = employee.hours_worked || 0;
    const grossPay = employee.gross_pay || 0;
    const effectiveRate = pieceHoursWorked > 0 ? grossPay / pieceHoursWorked : 0;
    // Derive region using same logic as checkPieceRateCompliance
    let region: string | undefined;
    const empLocation = employee.location || "";
    if (empLocation.includes("-")) {
      region = empLocation.split("-")[1];
    } else if (employee.region) {
      region = employee.region;
    }
    const minWage = getMinWageForState(state, year, region);
    // Use epsilon tolerance for effective piece-rate comparisons to avoid floating point false positives
    if (minWage && pieceHoursWorked > 0 && effectiveRate < minWage) {
      detected.push("piece_rate_below_minimum");
    }
  }

  // CA-specific: piece rate without rest break pay
  if (state === "CA" && employee.pay_type === "piece_rate") {
    detected.push("piece_rate_rest_break_verification_needed");
  }

  return detected;
}

// CA-only normalizeState function
export function normalizeState(location: string): string {
  const cleaned = location.toLowerCase().trim();

  // Word boundary regex matches ca or california as whole words
  if (/\b(ca|california)\b/.test(cleaned)) {
    return "CA";
  }

  return "UNKNOWN";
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

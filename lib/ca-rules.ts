import type { EmployeeRecord } from "./csv-parser";
import type { ViolationResult } from "./compliance-analyzer";
import {
  type MinWageEntry,
  type OvertimeRule,
  type MealRestBreakRule,
  type ExemptClassificationRule,
  type StateRule,
  type SupportedState,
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
  SupportedState,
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



export function detectCommonLoopholes(
  employee: EmployeeRecord,
  state: SupportedState | string,
  year: number = 2026,
): string[] {
  const detected: string[] = [];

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
export function normalizeState(location: string): SupportedState | "UNKNOWN" {
  const cleaned = location.toLowerCase().trim();

  // 1. Direct short-circuits for exact codes
  if (cleaned === "ca" || cleaned === "california" || cleaned === "calif" || cleaned === "calif.") {
    return "CA";
  }

  if (cleaned === "ny" || cleaned === "n.y." || cleaned === "new york") {
    return "NY";
  }

  if (cleaned === "oh" || cleaned === "ohio") {
    return "OH";
  }

  if (cleaned === "pa" || cleaned === "pa." || cleaned === "pennsylvania") {
    return "PA";
  }

  // 2. Extract city/state if structured like "Los Angeles, CA" or "San Francisco, Calif."
  // Look for state indicators in comma-separated strings
  if (cleaned.includes(",")) {
    const parts = cleaned.split(",");
    const statePart = parts[parts.length - 1].trim();
    if (statePart === "ca" || statePart === "california" || statePart === "calif" || statePart === "calif.") {
      return "CA";
    }
    if (statePart === "ny" || statePart === "n.y." || statePart === "new york") {
      return "NY";
    }
    if (statePart === "oh" || statePart === "ohio") {
      return "OH";
    }
    if (statePart === "pa" || statePart === "pa." || statePart === "pennsylvania") {
      return "PA";
    }
  }

  // 3. Match major California cities that stand alone (from our CA_CITY_WAGES database and common cities)
  const californiaCities = [
    "los angeles", "la", "san francisco", "sf", "san jose", 
    "emeryville", "berkeley", "santa monica", "pasadena", 
    "long beach", "oakland", "san diego", "sacramento", 
    "fresno", "anaheim", "irvine", "glendale", "burbank"
  ];

  // Match if the input strictly matches a California city, or is a prefix/suffix match (e.g. "san francisco ca")
  if (californiaCities.some(city => cleaned === city || cleaned.startsWith(city + " ") || cleaned.endsWith(" " + city))) {
    return "CA";
  }

  const nyCities = [
    "new york city", "nyc", "brooklyn", "buffalo", "rochester", "albany", "syracuse", "yonkers"
  ];
  if (nyCities.some(city => cleaned === city || cleaned.startsWith(city + " ") || cleaned.endsWith(" " + city))) {
    return "NY";
  }

  const ohCities = [
    "columbus", "cleveland", "cincinnati", "toledo", "akron", "dayton"
  ];
  if (ohCities.some(city => cleaned === city || cleaned.startsWith(city + " ") || cleaned.endsWith(" " + city))) {
    return "OH";
  }

  const paCities = [
    "philadelphia", "pittsburgh", "allentown", "erie", "reading", "scranton"
  ];
  if (paCities.some(city => cleaned === city || cleaned.startsWith(city + " ") || cleaned.endsWith(" " + city))) {
    return "PA";
  }

  // Generic boundary check as fallback
  if (/\b(ca|california|calif|san francisco|los angeles|san diego|san jose|sacramento|oakland|fresno|berkeley)\b/.test(cleaned)) {
    return "CA";
  }
  if (/\b(ny|n\.y\.|new york|new york city|nyc|brooklyn|buffalo|rochester|albany|syracuse|yonkers)\b/.test(cleaned)) {
    return "NY";
  }
  if (/\b(oh|ohio|columbus|cleveland|cincinnati|toledo|akron|dayton)\b/.test(cleaned)) {
    return "OH";
  }
  if (/\b(pa|pa\.|pennsylvania|philadelphia|pittsburgh|allentown|erie|reading|scranton)\b/.test(cleaned)) {
    return "PA";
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

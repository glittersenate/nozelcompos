import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import { 
  getOvertimeRules, 
  generatePaymentDeadline, 
  CA_RULES,
  STATE_RULES,
  SupportedState
} from "../shared/citations";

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

  // CA daily overtime with double-time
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
    // Generic FLSA-style weekly-only overtime calculation for non-CA states
    if (hoursWorked > overtimeRules.weeklyThreshold) {
      const weeklyOT = hoursWorked - overtimeRules.weeklyThreshold;
      totalOwed =
        overtimeRules.weeklyThreshold * hourlyRate +
        weeklyOT * hourlyRate * overtimeRules.weeklyMultiplier;
      description = `Employee reported ${hoursWorked} hours, exceeding weekly threshold of ${overtimeRules.weeklyThreshold} hours. Overtime premium not paid.`;
      detailedCalc = `${
        overtimeRules.weeklyThreshold
      }hrs @ $${hourlyRate.toFixed(2)} + ${weeklyOT}hrs @ $${(
        hourlyRate * overtimeRules.weeklyMultiplier
      ).toFixed(2)}`;
    } else {
      return null; // No violation
    }
  }

  const shortfall =
    Math.round((totalOwed - (employee.gross_pay || 0)) * 100) / 100;
  if (shortfall <= 0) return null; // No violation if properly paid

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
    law_citation: STATE_RULES[state as SupportedState]?.lawCitations.overtime ?? null,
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
        }): ${hoursOn7thDay.toFixed(1)}hrs at 1.5x`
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
        }): 8hrs at 1.5x + ${overtimeHours.toFixed(1)}hrs at 2x`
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
  if (state !== "CA") return null;

  const isHealthcare =
    employee.industry?.toLowerCase().includes("healthcare") ||
    employee.industry?.toLowerCase().includes("hospital") ||
    employee.industry?.toLowerCase().includes("nursing");

  if (!isHealthcare) return null;

  const hours = employee.hours_worked || 0;
  const maxHours = 60;
  const requirement = "12 hrs/day, 80 hrs/2 weeks";

  if (hours <= maxHours) return null;

  const excess = hours - maxHours;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "mandatory_overtime_limits",
    severity: "high",
    description: `Healthcare worker ${hours} hours exceeds ${state} limits (${requirement}). Excess: ${excess.toFixed(1)} hours. Cannot REQUIRE beyond limits.`,
    law_citation: "CA Labor Code §1182.14",
    penalty_estimate: "Civil penalties + DLSE fines",
    current_value: `${hours} hours`,
    required_value: `Cannot require >${requirement}`,
    suggested_fix: `Ensure hours are voluntary, not mandatory. Hire additional staff. Document employee consent.`,
    combo_violations: [],
    industry_context: "Healthcare-specific. Protects patient safety.",
    detected_loopholes: [],
  };
}

export function checkAgriculturalOvertimeThresholds(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (state !== "CA") return null;
  if (!employee.agricultural_worker) return null;

  const hours = employee.hours_worked || 0;
  let threshold = 40;
  let required = "Standard 40 hours";

  // CA: Phase-in to 40 hours by 2022 (completed)
  if (state === "CA") {
    threshold = 40; // Daily: 8.5 hrs in 2022+
    required = "40 hrs/week or 8.5 hrs/day";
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
    law_citation: "CA Labor Code §857",
    penalty_estimate: `$${shortfall.toFixed(2)} + liquidated damages`,
    current_value: `${hours} hrs, ${threshold} threshold`,
    required_value: `OT after ${threshold} hrs`,
    suggested_fix: `Pay $${shortfall.toFixed(2)} OT back wages. Update payroll for agricultural ${threshold}-hour threshold.`,
    combo_violations: ["overtime"],
    industry_context: `${state} has special agricultural OT rules.`,
    detected_loopholes: [],
  };
}

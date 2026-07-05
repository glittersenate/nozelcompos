import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import { getWageOrder } from "../classification/wage-orders";
import { 
  getMealRestBreakRules, 
  generatePaymentDeadline, 
  CA_RULES,
  STATE_RULES,
  SupportedState
} from "../shared/citations";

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

  const hourlyRate =
    employee.hourly_rate || (employee.gross_pay || 0) / (hoursWorked || 1);

  const wageOrder = getWageOrder(employee.industry);

  let shiftSpansOver10Hours = false;
  if (employee.shift_start_time && employee.shift_end_time) {
    const startMin = parseTimeStringToMinutes(employee.shift_start_time);
    const endMin = parseTimeStringToMinutes(employee.shift_end_time);
    if (startMin !== null && endMin !== null) {
      let spanMinutes = endMin - startMin;
      if (spanMinutes < 0) {
        spanMinutes += 24 * 60;
      }
      const spanHours = spanMinutes / 60;
      if (spanHours > 10) {
        shiftSpansOver10Hours = true;
      }
    }
  }

  // If actual break schedule data is NOT available, flag the violation but request data
  if (!hasBreakScheduleData) {
    let desc = `Hours reported (${hoursWorked}) exceed meal/rest break thresholds (IWC Wage Order ${wageOrder}). Cannot calculate exact penalties without daily break schedule data.`;
    if (shiftSpansOver10Hours) {
      desc += " Note: Shift spans >10 hours, triggering spread of hours interaction.";
    }

    return {
      employee_name: employee.name || "Unknown",
      violation_type: "meal_rest_break",
      severity: "high",
      description: desc,
      law_citation: STATE_RULES[state as SupportedState]?.lawCitations.mealBreaks 
        ? `${STATE_RULES[state as SupportedState]?.lawCitations.mealBreaks}${state === "CA" ? `; IWC Wage Order ${wageOrder}, §11` : ""}`
        : null,
      penalty_estimate: "Pending break schedule data for calculation",
      current_value: "Break schedule data not provided in employee record",
      required_value: `Daily work_schedule with hours/day (e.g., "2024-01-15: 10 hours") and actual breaks taken (e.g., "daily_break_hours" field)`,
      suggested_fix: `1. Provide detailed daily work schedule for ${employee.name || "[Employee Name]"} for the past 90 days.\n2. Include hours worked and meal/rest breaks taken each day in CSV format.\n3. Once data is provided, we will calculate exact missed breaks and owed premium pay.\n4. Expected timeline: ${generatePaymentDeadline()} to complete analysis and issue corrective payment.`,
      combo_violations: shiftSpansOver10Hours ? ["spread_of_hours"] : [],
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
    description: `Employee missed ${actualMealBreaksMissed} meal breaks and ${actualRestBreaksMissed} rest breaks per schedule analysis. Premium pay owed: $${totalBreakPayOwed.toFixed(2)}.${shiftSpansOver10Hours ? " Note: Shift spans >10 hours, triggering spread of hours interaction." : ""}`,
    law_citation: STATE_RULES[state as SupportedState]?.lawCitations.mealBreaks 
      ? `${STATE_RULES[state as SupportedState]?.lawCitations.mealBreaks}${state === "CA" ? `; IWC Wage Order ${wageOrder}, §11` : ""}`
      : null,
    penalty_estimate: `$${totalBreakPayOwed.toFixed(2)} in premium wages + DLSE penalties + interest`,
    current_value: `${actualMealBreaksMissed} meal breaks and ${actualRestBreaksMissed} rest breaks taken`,
    required_value: `${mealBreakRules.mealDurationMinutes}-minute meal after ${mealBreakRules.mealPeriodHours} hours; ${mealBreakRules.restBreakMinutes}-minute rest per 4 hours`,
    suggested_fix: suggestedFix,
    combo_violations: shiftSpansOver10Hours ? ["spread_of_hours"] : [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkSecondMealPeriod(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Only applies to California
  if (state !== "CA") return null;

  const hoursWorked = employee.hours_worked || 0;

  // Second meal period required after 10 hours
  if (hoursWorked <= 10) return null;

  // Check meal breaks taken
  const mealBreaksTaken = employee.meal_breaks_taken || 0;

  // If 2+ meal breaks taken, compliant
  if (mealBreaksTaken >= 2) return null;

  // Calculate penalty: 1 hour at regular rate per missed break
  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const premiumOwed = hourlyRate; // 1 hour premium

  const deadline = generatePaymentDeadline();

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "second_meal_period",
    severity: "high",
    description: `Worked ${hoursWorked} hours with only ${mealBreaksTaken} meal break(s). CA requires second 30-minute meal period after 10 hours. Premium owed: $${premiumOwed.toFixed(2)}.`,
    law_citation: "CA Labor Code §512",
    penalty_estimate: `$${premiumOwed.toFixed(2)} in premium pay + DLSE penalties`,
    current_value: `${mealBreaksTaken} meal break(s) for ${hoursWorked} hours`,
    required_value: "2 meal breaks (30 min each) for shifts over 10 hours",
    suggested_fix: `1. Calculate all shifts >10 hours in past 3 years with <2 meal breaks.\n2. Pay premium: 1 hour at regular rate ($${hourlyRate.toFixed(2)}/hr) per violation.\n3. Issue check for $${premiumOwed.toFixed(2)} by ${deadline}.\n4. Update scheduling: Automatically schedule 2nd meal break for shifts >10 hours.\n5. CA LAW: 2nd meal can be waived ONLY if shift is ≤12 hours AND 1st meal was not waived AND employee consents in writing.\n6. Implement break tracking system to monitor compliance.\n7. Train managers: Second meal break is REQUIRED after 10 hours (no exceptions unless valid waiver).`,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkAutoDeductMealBreaks(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Check if auto-deduct is happening
  if (
    !employee.auto_deduct_breaks ||
    employee.meal_breaks_taken === undefined
  ) {
    return null;
  }

  // Check if scheduled breaks don't match actual breaks taken
  const scheduledBreaks = employee.scheduled_breaks || 0;
  const actualBreaks = employee.meal_breaks_taken || 0;

  // If auto-deducting more breaks than actually taken
  if (scheduledBreaks <= actualBreaks) return null;

  const missedBreaksAutoDeducted = scheduledBreaks - actualBreaks;
  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  // Calculate wage theft: 0.5 hour per missed break (30 min meal)
  const stolenWages =
    Math.round(missedBreaksAutoDeducted * 0.5 * hourlyRate * 100) / 100;

  const deadline = generatePaymentDeadline();
  const trebleDamages = stolenWages * 3;

  let penaltyEst = `$${stolenWages.toFixed(2)} in back wages + premium pay for missed breaks + liquidated damages + DLSE penalties. Class action risk.`;
  if (state === "CA") {
    penaltyEst = `$${stolenWages.toFixed(2)} in back wages + $${trebleDamages.toFixed(2)} in statutory treble damages (CA Labor Code §226.7) + attorney's fees & costs.`;
  }

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "auto_deduct_breaks",
    severity: "critical",
    description: `WAGE THEFT: Payroll automatically deducts ${scheduledBreaks} meal breaks but employee only took ${actualBreaks}. Auto-deducting ${missedBreaksAutoDeducted} unpaid breaks = $${stolenWages.toFixed(2)} stolen wages. This is time-shaving.`,
    law_citation:
      state === "CA"
        ? "CA Labor Code §226.7, Brinker Restaurant Corp. v. DLSE"
        : "FLSA §6, §7; State wage theft laws",
    penalty_estimate: penaltyEst,
    current_value: `Auto-deducted ${scheduledBreaks} breaks but took only ${actualBreaks}`,
    required_value: "Pay for all hours worked; no automatic deductions for untaken breaks",
    suggested_fix: `1. Immediately cease auto-deduction practice for employees reporting missed breaks.\n2. Reconcile timesheets for past 3 years to identify auto-deductions where breaks weren't taken.\n3. Pay back wages ($${stolenWages.toFixed(2)}) + 1 hour meal period premium for each shift by ${deadline}.\n4. Implement employee sign-off system confirming breaks were taken daily.\n5. Train payroll team: All hours worked must be paid; auto-deduction is a high audit risk.`,
    combo_violations: [],
    industry_context: "HOSPITALITY/RETAIL WARNING: Auto-deduction without verification is illegal in CA and highly targeted by plaintiffs.",
    detected_loopholes: [],
  };
}

export function checkMealBreakTiming(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (state !== "CA") return null;

  if (!employee.meal_break_start_time || !employee.shift_start_time) {
    return null;
  }

  const hours = employee.hours_worked || 0;
  if (hours <= 5) return null;

  const shiftStart = new Date(employee.shift_start_time);
  const mealStart = new Date(employee.meal_break_start_time);
  const hoursBeforeMeal =
    (mealStart.getTime() - shiftStart.getTime()) / (1000 * 60 * 60);

  if (hoursBeforeMeal <= 5) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const premium = hourlyRate;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "meal_break_timing",
    severity: "high",
    description: `Meal break at ${hoursBeforeMeal.toFixed(1)} hours. CA requires START before 5th hour ends. Premium: $${premium.toFixed(2)}.`,
    law_citation: "CA Labor Code §512, Brinker",
    penalty_estimate: `$${premium.toFixed(2)}`,
    current_value: `${hoursBeforeMeal.toFixed(1)} hours`,
    required_value: "≤5.0 hours (must START by 5:00:00)",
    suggested_fix: `Pay $${premium.toFixed(2)}. Schedule meals by 4.5 hours. Train managers: meal must START before 5th hour completes.`,
    combo_violations: ["meal_rest_break"],
    industry_context: "Common in restaurants/healthcare during rush periods.",
    detected_loopholes: [],
  };
}

function parseTimeStringToMinutes(timeStr: string): number | null {
  if (!timeStr) return null;
  const dateParsed = Date.parse(timeStr);
  if (!isNaN(dateParsed)) {
    const d = new Date(dateParsed);
    return d.getHours() * 60 + d.getMinutes();
  }
  const clean = timeStr.trim().toUpperCase();
  const match = clean.match(/^(\d+):(\d+)\s*(AM|PM)?$/);
  if (match) {
    let hours = parseInt(match[1]);
    const minutes = parseInt(match[2]);
    const ampm = match[3];
    if (ampm === "PM" && hours < 12) hours += 12;
    if (ampm === "AM" && hours === 12) hours = 0;
    return hours * 60 + minutes;
  }
  return null;
}


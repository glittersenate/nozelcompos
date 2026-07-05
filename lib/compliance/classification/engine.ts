import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import { getWageOrder } from "./wage-orders";
import {
  getExemptClassificationRules,
  generatePaymentDeadline,
  CA_RULES,
  getMinWageForState,
  STATE_RULES,
  SupportedState,
} from "../shared/citations";

export function checkExemptClassification(
  employee: EmployeeRecord,
  state: string,
  year: number = 2026,
): ViolationResult | null {
  // Only check if employee is classified as exempt
  if (!employee.classification?.toLowerCase().includes("exempt")) {
    return null;
  }

  const exemptRule = getExemptClassificationRules(state, year);
  if (!exemptRule) return null;

  // Calculate annual salary
  let annualSalary = 0;
  if (employee.salary) {
    annualSalary = employee.salary;
  } else if (employee.hourly_rate) {
    annualSalary = employee.hourly_rate * 2080; // 40 hrs/week * 52 weeks
  } else {
    return null; // Insufficient data
  }

  // Perform duties test - check if job title contains exempt keywords
  const rawJobTitle = employee.job_title || "";
  const jobTitle = rawJobTitle.toLowerCase();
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

  // Check if salary meets threshold or duties test fails
  const salaryShortfall = exemptRule.salaryThreshold - annualSalary;
  const hasJobTitle = rawJobTitle.trim().length > 0;
  const dutiesTestFails = !hasJobTitle || !hasExemptDuties;

  if (salaryShortfall <= 0 && !dutiesTestFails) {
    return null; // No violation - properly classified
  }

  const wageOrder = getWageOrder(employee.industry);

  // Calculate estimated back wages for potential overtime (illustrative estimate: 10 hours/week at 1.5x; actual depends on work schedule)
  const overtimeHoursPerWeek = 10;
  const weeksPerYear = 52;
  const overtimeMultiplier = 1.5;
  const hourlyRate = employee.hourly_rate || annualSalary / 2080;
  const backWagesOwed =
    overtimeHoursPerWeek * weeksPerYear * hourlyRate * (overtimeMultiplier - 1);

  const severity =
    salaryShortfall > exemptRule.salaryThreshold * 0.2 ? "critical" : "high";
  const decisionDeadline = new Date();
  decisionDeadline.setDate(decisionDeadline.getDate() + 14);
  const decisionDateStr = decisionDeadline.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const reclassificationDate = new Date();
  reclassificationDate.setDate(reclassificationDate.getDate() + 7);
  const reclassificationDateStr = reclassificationDate.toLocaleDateString(
    "en-US",
    {
      year: "numeric",
      month: "long",
      day: "numeric",
    },
  );
  const wagesPaymentDeadline = generatePaymentDeadline();

  let descriptionParts: string[] = [];
  if (salaryShortfall > 0) {
    descriptionParts.push(
      `salary $${annualSalary.toFixed(
        0,
      )} below threshold of $${exemptRule.salaryThreshold.toFixed(0)}`,
    );
  }
  if (dutiesTestFails) {
    if (!hasJobTitle) {
      descriptionParts.push("job title missing; cannot validate exempt duties");
    } else {
      descriptionParts.push(
        `job title "${employee.job_title}" does not indicate exempt duties`,
      );
    }
  }

  let suggestedFix = `DECISION REQUIRED BY ${decisionDateStr}. Choose one option:\n\n`;
  suggestedFix += `OPTION 1 - RECLASSIFY AS NON-EXEMPT:\n`;
  suggestedFix += `1. Reclassify ${employee.name || "[Employee Name]"} as non-exempt effective ${reclassificationDateStr}.\n`;
  suggestedFix += `2. Calculate back overtime wages: ${overtimeHoursPerWeek} hours/week × 52 weeks × $${hourlyRate.toFixed(
    2,
  )}/hr × 0.5 (overtime premium) = $${backWagesOwed.toFixed(2)}.\n`;
  suggestedFix += `3. Pay $${backWagesOwed.toFixed(
    2,
  )} in back overtime wages by ${wagesPaymentDeadline}.\n`;
  suggestedFix += `4. Update payroll system to track overtime for this employee.\n`;
  suggestedFix += `5. Provide written reclassification notice to employee.\n\n`;
  suggestedFix += `OPTION 2 - MAINTAIN EXEMPT STATUS:\n`;
  suggestedFix += `1. Increase annual salary from $${annualSalary.toFixed(
    0,
  )} to minimum $${exemptRule.salaryThreshold.toFixed(0)} effective ${reclassificationDateStr}.\n`;
  suggestedFix += `2. Adjustment payment for current period: $${(
    (exemptRule.salaryThreshold - annualSalary) /
    12
  ).toFixed(2)} (prorated to ${reclassificationDateStr}).\n`;
  suggestedFix += `3. Ensure job duties align with exempt classification (${exemptKeywords.join(
    ", ",
  )}).\n`;
  suggestedFix += `4. Document classification rationale in employee file.\n`;
  suggestedFix += `5. Provide written salary increase notice to employee.`;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "exempt_misclassification",
    severity,
    description: `Employee improperly classified as exempt: ${descriptionParts.join(
      "; ",
    )}. Misclassified employees are entitled to overtime pay. Decision required by ${decisionDateStr}.`,
    law_citation: STATE_RULES[state as SupportedState]?.lawCitations.exemptClassification 
      ? `${STATE_RULES[state as SupportedState]?.lawCitations.exemptClassification}${state === "CA" ? `; IWC Wage Order ${wageOrder}, §1(A)` : ""}`
      : null,
    penalty_estimate: `Illustrative estimate: $${backWagesOwed.toFixed(
      2,
    )} in back overtime wages (based on standard 10hr/week model) + DLSE penalties + interest`,
    current_value: `Annual salary: $${annualSalary.toFixed(
      0,
    )}, Classification: ${employee.classification}`,
    required_value: `Minimum salary: $${exemptRule.salaryThreshold.toFixed(
      0,
    )}, Duties test: Must have ${exemptKeywords.join(" | ")} in job title`,
    suggested_fix: suggestedFix,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkPieceRateRestBreakCompliance(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Only applies to California piece-rate workers
  if (state !== "CA" || employee.pay_type !== "piece_rate") {
    return null;
  }

  const hoursWorked = employee.hours_worked || 0;
  if (hoursWorked <= 0) return null;

  // CA Labor Code §226.2: Rest breaks must be paid separately
  // 1 paid 10-minute rest break for every 4 hours worked
  const requiredRestBreakMinutes = Math.ceil(hoursWorked / 4) * 10;
  const requiredRestBreakHours = requiredRestBreakMinutes / 60;

  // Calculate hourly rate from gross_pay (piece-rate compensation)
  const effectiveRate = (employee.gross_pay || 0) / (hoursWorked || 1);
  const requiredRestBreakPay = requiredRestBreakHours * effectiveRate;

  const providedRestBreakPay = employee.rest_break_pay || 0;
  const shortfall =
    Math.round((requiredRestBreakPay - providedRestBreakPay) * 100) / 100;

  if (shortfall <= 0.01) {
    return null; // Sufficient or properly paid
  }

  const paymentDeadline = generatePaymentDeadline();

  let suggestedFix = `1. Calculate required rest break compensation: ${hoursWorked} hours ÷ 4 = ${Math.ceil(hoursWorked / 4)} breaks × 10 minutes each = ${requiredRestBreakMinutes} minutes.\n`;
  suggestedFix += `2. Convert to payment: ${requiredRestBreakHours.toFixed(2)} hours × $${effectiveRate.toFixed(2)}/hr = $${requiredRestBreakPay.toFixed(2)} owed.\n`;
  suggestedFix += `3. Subtract already-paid rest break amounts: $${requiredRestBreakPay.toFixed(2)} - $${providedRestBreakPay.toFixed(2)} = $${shortfall.toFixed(2)} shortfall.\n`;
  suggestedFix += `4. Issue check for $${shortfall.toFixed(2)} by ${paymentDeadline}.\n`;
  suggestedFix += `5. Establish separate tracking in payroll: Create "rest_break_pay" field in time/attendance system.\n`;
  suggestedFix += `6. Configure payroll to auto-calculate: Rest breaks = ROUNDUP(hours_worked/4) × 10 minutes × hourly_rate/60.\n`;
  suggestedFix += `7. Modify CSV upload template to include separate "rest_break_pay" column for manual entry during transition.\n`;
  suggestedFix += `8. Train payroll staff: Rest breaks are ALWAYS paid separately for piece-rate workers, even if already paid piece-rate for the day.\n`;
  suggestedFix += `9. Conduct quarterly audit of piece-rate payments to verify rest break compliance.`;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "piece_rate_rest_break",
    severity: "high",
    description: `Piece-rate worker under-compensated for required rest breaks by $${shortfall.toFixed(2)}. CA Labor Code §226.2 requires ${requiredRestBreakMinutes} minutes of paid rest ($${requiredRestBreakPay.toFixed(2)}); received $${providedRestBreakPay.toFixed(2)}.`,
    law_citation: "CA Labor Code §226.2",
    penalty_estimate: `$${shortfall.toFixed(
      2,
    )} in back rest break pay + wage order penalties + interest`,
    current_value: `Rest break pay: $${providedRestBreakPay.toFixed(2)}`,
    required_value: `$${requiredRestBreakPay.toFixed(
      2,
    )} (${requiredRestBreakMinutes} minutes at $${effectiveRate.toFixed(
      2,
    )}/hr)`,
    suggested_fix: suggestedFix,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkPieceRateCompliance(
  employee: EmployeeRecord,
  state: string,
  year: number = 2026,
): ViolationResult | null {
  const payType = employee.pay_type?.toLowerCase();
  if (payType !== "piece_rate" && payType !== "commission") {
    return null;
  }

  // Determine region for min wage
  let region: string | undefined;
  const employeeLocation = employee.location || "";
  if (employeeLocation.includes("-")) {
    region = employeeLocation.split("-")[1];
  } else if (employee.region) {
    region = employee.region;
  }

  const minWage = getMinWageForState(state, year, region);
  const hoursWorked = employee.hours_worked || 0;
  if (!minWage || hoursWorked <= 0) return null;

  const effectiveRate = (employee.gross_pay || 0) / (hoursWorked || 1);
  if (effectiveRate >= minWage) {
    return null;
  }

  const regionStr = region ? ` (${region})` : "";
  const backWages =
    Math.round((minWage - effectiveRate) * hoursWorked * 100) / 100;
  const violationType =
    payType === "piece_rate"
      ? "piece_rate_minimum_wage"
      : "commission_below_minimum";

  const paymentDeadline = generatePaymentDeadline();

  let suggestedFix = `1. Calculate shortfall: (${minWage.toFixed(2)}/hr - ${effectiveRate.toFixed(2)}/hr) × ${hoursWorked} hours = $${backWages.toFixed(2)} owed.\n`;
  suggestedFix += `2. Issue check for $${backWages.toFixed(2)} by ${paymentDeadline}.\n`;
  suggestedFix += `3. Review compensation structure: piece rates must average at least $${minWage.toFixed(2)}/hr including all productive hours.\n`;
  suggestedFix += `4. Implement dual-track system: hourly minimum wage tracking PLUS piece-rate productivity pay.\n`;
  suggestedFix += `5. Set up weekly audit: track hourly equivalent = (total_pay ÷ hours_worked) vs $${minWage.toFixed(2)} minimum.\n`;
  suggestedFix += `6. Document adjustment in employee file with calculation breakdown.\n`;
  suggestedFix += `7. Prospectively increase piece rates or adjust rates to ensure future compliance with $${minWage.toFixed(2)}/hr floor.`;

  if (state === "CA" && payType === "piece_rate") {
    suggestedFix += `\n8. CA REQUIREMENT: Implement separate paid rest breaks for piece-rate workers per Labor Code §226.2; calculate as ${Math.ceil(hoursWorked / 4)} breaks × 10 min/break = ${Math.ceil(hoursWorked / 4) * 10} minutes paid rest time.`;
  }

  return {
    employee_name: employee.name || "Unknown",
    violation_type: violationType,
    severity: "critical",
    description: `${payType!.replace(
      "_",
      " ",
    )} worker paid $${effectiveRate.toFixed(
      2,
    )}/hr, below ${state}${regionStr} minimum wage of $${minWage}/hr. Back wages owed: $${backWages.toFixed(2)}.`,
    law_citation:
      STATE_RULES[state as SupportedState]?.lawCitations.pieceRate || STATE_RULES[state as SupportedState]?.lawCitations.minWage || null,
    penalty_estimate: `$${backWages.toFixed(2)} in back wages + wage order penalties + interest`,
    current_value: `${effectiveRate.toFixed(2)}/hr`,
    required_value: `$${minWage}/hr minimum`,
    suggested_fix: suggestedFix,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

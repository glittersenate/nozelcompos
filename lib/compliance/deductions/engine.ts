import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import {
  getMinWageForState,
  generatePaymentDeadline,
  CA_RULES,
  SupportedState,
} from "../shared/citations";

export function checkIllegalWageDeductions(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.deductions || employee.deductions.length === 0) {
    return null;
  }

  const illegalDeductionTypes = [
    "register_shortage",
    "cash_shortage",
    "walkout",
    "breakage",
    "damaged_goods",
    "uniform",
    "tools",
    "equipment",
    "training",
  ];

  const foundIllegalDeductions = employee.deductions.filter((d: any) =>
    illegalDeductionTypes.some((type) =>
      d.type?.toLowerCase().includes(type.replace("_", " ")),
    ),
  );

  if (foundIllegalDeductions.length === 0) return null;

  const totalIllegalDeductions = foundIllegalDeductions.reduce(
    (sum: number, d: any) => sum + (d.amount || 0),
    0,
  );

  const deadline = generatePaymentDeadline();
  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const minWage = getMinWageForState(state as SupportedState, 2026);

  const netHourlyRate =
    hourlyRate - totalIllegalDeductions / (employee.hours_worked || 1);
  const belowMinWage = minWage && netHourlyRate < minWage;

  const hasTipRelatedDeduction = foundIllegalDeductions.some((d: any) =>
    ["walkout", "breakage", "damaged_goods", "register_shortage", "cash_shortage"].some(t => d.type?.toLowerCase().includes(t.replace("_", " ")))
  );

  let updatedSeverity: "critical" | "high" | "medium" | "low" = belowMinWage ? "critical" : "high";
  if (state === "CA" && hasTipRelatedDeduction) {
    updatedSeverity = "critical";
  }

  const trebleDamages = totalIllegalDeductions * 3;
  let penaltyEst = `$${totalIllegalDeductions.toFixed(2)} reimbursement + ${belowMinWage ? "minimum wage back wages +" : ""} statutory penalties + liquidated damages`;
  if (state === "CA") {
    penaltyEst = `$${totalIllegalDeductions.toFixed(2)} reimbursement + $${trebleDamages.toFixed(2)} statutory treble damages (CA Labor Code §221/§400-410) + attorney's fees & costs. Statute of limitations: 4 years.`;
  }

  let desc = `Illegal wage deductions totaling $${totalIllegalDeductions.toFixed(2)}: ${foundIllegalDeductions.map((d: any) => `${d.type} ($${d.amount})`).join(", ")}. ${state} prohibits deductions for business expenses, register shortages, breakage, uniforms.${belowMinWage ? " CRITICAL: Deductions reduced pay below minimum wage." : ""}`;
  if (state === "CA" && hasTipRelatedDeduction) {
    desc += " CA prohibits all tip deductions except authorized tip pooling.";
  }

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "illegal_wage_deduction",
    severity: updatedSeverity,
    description: desc,
    law_citation:
      state === "CA"
        ? "CA Labor Code §221, §400-410"
        : "State wage deduction laws",
    penalty_estimate: penaltyEst,
    current_value: `Net pay after deductions: $${((employee.gross_pay || 0) - totalIllegalDeductions).toFixed(2)}`,
    required_value: `Gross pay without illegal deductions: $${(employee.gross_pay || 0).toFixed(2)}`,
    suggested_fix: `1. IMMEDIATELY reimburse $${totalIllegalDeductions.toFixed(2)} to ${employee.name || "[Employee Name]"} by ${deadline}.\n2. Prohibited deductions: ${foundIllegalDeductions.map((d: any) => d.type).join(", ")}.\n3. ${state} LAW: Employers must bear business costs (register shortages, walkouts, breakage, uniforms, tools).\n4. Remove all policies allowing such deductions from employee handbook.\n5. Audit all employees for past 3 years; reimburse all illegal deductions.\n6. ${belowMinWage ? "URGENT: Pay also violated minimum wage - calculate additional back wages owed." : ""}\n7. Train management: NEVER deduct for business expenses, mistakes, or losses.\n8. Update payroll system to block prohibited deduction types.`,
    combo_violations: belowMinWage ? ["minimum_wage"] : [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkTipPoolingWithManagers(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (
    !employee.classification?.toLowerCase().includes("tipped") &&
    !employee.tips_received
  ) {
    return null;
  }

  if (
    !employee.tip_pool_participants ||
    employee.tip_pool_participants.length === 0
  ) {
    return null;
  }

  const managerKeywords = [
    "manager",
    "supervisor",
    "owner",
    "director",
    "executive",
    "boss",
    "head",
  ];

  const hasManagersInPool = employee.tip_pool_participants.some((p: string) =>
    managerKeywords.some((keyword) => p.toLowerCase().includes(keyword)),
  );

  if (!hasManagersInPool) return null;

  const managersInPool = employee.tip_pool_participants.filter((p: string) =>
    managerKeywords.some((keyword) => p.toLowerCase().includes(keyword)),
  );

  const tipsReceived = employee.tips_received || 0;
  const estimatedLoss = Math.round(tipsReceived * 0.15 * 100) / 100;

  const deadline = generatePaymentDeadline();

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "illegal_tip_pooling",
    severity: "critical",
    description: `Illegal tip pooling with managers/supervisors: ${managersInPool.join(", ")}. Federal law (FLSA) and ${state} law prohibit managers from participating in tip pools. Estimated tip loss: $${estimatedLoss.toFixed(2)}.`,
    law_citation: "FLSA §203(m), DOL Final Rule 2021",
    penalty_estimate: `$${estimatedLoss.toFixed(2)} in reimbursed tips + liquidated damages (2x) = $${(estimatedLoss * 2).toFixed(2)} + attorney fees`,
    current_value: `Tip pool includes: ${employee.tip_pool_participants.join(", ")}`,
    required_value:
      "Tip pool limited to non-supervisory, customer-facing staff only (servers, bussers, bartenders)",
    suggested_fix: `1. IMMEDIATELY remove all managers/supervisors from tip pool: ${managersInPool.join(", ")}.\n2. Calculate tips shared with managers for past 3 years.\n3. Reimburse ${employee.name || "[Employee Name]"} estimated $${estimatedLoss.toFixed(2)} + actual calculated amount by ${deadline}.\n4. FEDERAL LAW: Managers, supervisors, and owners CANNOT participate in tip pools under any circumstances.\n5. Redefine tip pool: Only non-supervisory, customer-facing employees (servers, bussers, bartenders, hosts, food runners).\n6. Update tip pooling policy in employee handbook immediately.\n7. Train all staff: Report to DOL if managers take tips.\n8. PENALTY RISK: Employees can sue for 2x tips + attorney fees; DOL can impose additional penalties.`,
    combo_violations: [],
    industry_context:
      "HOSPITALITY CRITICAL: Tip pooling violations are the #1 wage theft issue in restaurants. DOL actively investigates.",
    detected_loopholes: [],
  };
}

export function checkReportingTimePay(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (state !== "CA") return null;

  if (
    employee.scheduled_hours === undefined ||
    employee.actual_hours_worked === undefined
  ) {
    return null;
  }

  const scheduled = employee.scheduled_hours || 0;
  const actual = employee.actual_hours_worked || 0;

  if (actual >= scheduled || actual >= 4) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  const minimumHoursOwed = scheduled >= 4 ? 4 : 2;
  const shortfall = minimumHoursOwed - actual;
  const owedPay = Math.round(shortfall * hourlyRate * 100) / 100;

  if (owedPay <= 0) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "reporting_time_pay",
    severity: "high",
    description: `Employee scheduled ${scheduled} hours but only worked ${actual} hours. CA requires minimum ${minimumHoursOwed} hours reporting time pay. Owed: $${owedPay.toFixed(2)}.`,
    law_citation: "CA IWC Wage Order §5",
    penalty_estimate: `$${owedPay.toFixed(2)} in reporting time pay`,
    current_value: `Paid for ${actual} hours`,
    required_value: `Minimum ${minimumHoursOwed} hours pay`,
    suggested_fix: `Pay reporting time premium of $${owedPay.toFixed(2)}. Update policy to notify employees of shift cancellations in advance.`,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkOnCallPay(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.on_call_hours || employee.on_call_hours === 0) {
    return null;
  }

  const onCallPay = employee.on_call_pay || 0;
  if (onCallPay > 0) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  const estimatedOwed =
    Math.round(employee.on_call_hours * hourlyRate * 0.5 * 100) / 100;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "on_call_pay",
    severity: "high",
    description: `${employee.on_call_hours} on-call hours with no compensation. Restricted on-call time is compensable. Estimated: $${estimatedOwed.toFixed(2)}.`,
    law_citation:
      state === "CA" ? "Morillion v. Royal Packing (2000)" : "FLSA §785.17",
    penalty_estimate: `$${estimatedOwed.toFixed(2)} + liquidated damages`,
    current_value: `${employee.on_call_hours} hrs, $0 paid`,
    required_value: "Compensable if significantly restricted",
    suggested_fix: `Pay on-call time or reduce restrictions. Calculate: ${employee.on_call_hours} hrs × 50% rate.`,
    combo_violations: [],
    industry_context: "Common in healthcare, IT, maintenance",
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

export function checkSpreadOfHoursPay(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (state !== "CA") return null;
  if (!employee.shift_start_time || !employee.shift_end_time) return null;

  const startMin = parseTimeStringToMinutes(employee.shift_start_time);
  const endMin = parseTimeStringToMinutes(employee.shift_end_time);
  if (startMin === null || endMin === null) return null;

  let spanMinutes = endMin - startMin;
  if (spanMinutes < 0) {
    spanMinutes += 24 * 60; // Crosses midnight
  }
  const spanHours = spanMinutes / 60;
  if (spanHours <= 10) return null;

  const currentYear = new Date().getFullYear();
  const minWage = getMinWageForState("CA", currentYear) || 16.9;
  const paid = employee.spread_of_hours_pay || 0;
  const shortfall = Math.round((minWage - paid) * 100) / 100;

  if (shortfall <= 0) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "spread_of_hours",
    severity: "high",
    description: `Employee worked a shift spanning ${spanHours.toFixed(1)} hours (>10 hours) but was not paid the 1-hour spread of hours premium of $${minWage.toFixed(2)}.`,
    law_citation: "CA IWC Wage Order 4, §4(C)",
    penalty_estimate: `$${shortfall.toFixed(2)} in unpaid premium`,
    current_value: `$${paid.toFixed(2)} paid`,
    required_value: `$${minWage.toFixed(2)} owed`,
    suggested_fix: `Pay spread of hours premium of $${shortfall.toFixed(2)}. Update scheduling to avoid shifts spanning more than 10 hours without premium compensation.`,
    combo_violations: [],
    industry_context: "Common in hospitality and retail where split shifts or long days are scheduled.",
    detected_loopholes: [],
  };
}

export function checkOnCallPayRestrictions(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  // Check if employee is in SF, LA, or other cities with on-call restrictions
  // This requires city-level data; for now, return null with comment for future expansion
  return null;
}

export function checkCallInCallBackPay(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (state !== "CA") return null;

  if (!employee.call_in_shift || !employee.actual_hours_worked) {
    return null;
  }

  const actualHours = employee.actual_hours_worked || 0;
  if (actualHours >= 4) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);

  const minimumHours = state === "CA" ? 2 : 4;
  const shortfall = minimumHours - actualHours;
  const owedPay = Math.round(shortfall * hourlyRate * 100) / 100;

  if (owedPay <= 0) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "call_in_pay",
    severity: "medium",
    description: `Call-in shift ${actualHours} hours. Minimum ${minimumHours}-hour pay required. Owed: $${owedPay.toFixed(2)}.`,
    law_citation: "CA IWC Wage Order §5",
    penalty_estimate: `$${owedPay.toFixed(2)}`,
    current_value: `${actualHours} hours`,
    required_value: `${minimumHours} hours minimum`,
    suggested_fix: `Pay $${owedPay.toFixed(2)} call-in premium.`,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkPayFrequency(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.pay_frequency) {
    return null;
  }

  const frequency = employee.pay_frequency.toLowerCase();
  let violation = false;
  let required = "";

  if (state === "CA" && frequency === "monthly") {
    violation = true;
    required = "Semi-monthly minimum";
  }

  if (!violation) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "pay_frequency",
    severity: "medium",
    description: `Paid ${frequency}, violates ${state} requirement: ${required}.`,
    law_citation: "CA Labor Code §204",
    penalty_estimate: "Statutory penalties",
    current_value: employee.pay_frequency,
    required_value: required,
    suggested_fix: `Change pay frequency to ${required}. Notify employees.`,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkUniformEquipmentCosts(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  const uniformCost = employee.uniform_cost || 0;
  const equipmentCost = employee.equipment_cost || 0;
  const totalCost = uniformCost + equipmentCost;

  if (totalCost === 0) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const currentYear = new Date().getFullYear();
  const minWage = getMinWageForState(state as SupportedState, currentYear) ?? (state === "CA" ? 16.9 : 7.25);
  const netRate = hourlyRate - totalCost / (employee.hours_worked || 1);
  const belowMin = netRate < minWage;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "uniform_equipment_cost",
    severity: belowMin ? "critical" : "high",
    description: `Charged $${totalCost.toFixed(2)} for uniforms/equipment. ${state === "CA" ? "ILLEGAL: Must provide free." : "Reduces below minimum wage."}`,
    law_citation:
      state === "CA"
        ? "CA Labor Code §2802"
        : "FLSA §203(m)",
    penalty_estimate: `$${totalCost.toFixed(2)} reimbursement`,
    current_value: `Charged $${totalCost.toFixed(2)}`,
    required_value: state === "CA"
      ? "No cost to employee"
      : "Cannot reduce below min wage",
    suggested_fix: `Reimburse $${totalCost.toFixed(2)}. Remove charges from payroll.`,
    combo_violations: belowMin ? ["minimum_wage"] : [],
    industry_context: "Common in healthcare, hospitality, construction",
    detected_loopholes: [],
  };
}

export function checkDualJobsSplitRate(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.tipped_hours || !employee.non_tipped_hours) {
    return null;
  }

  const tipped = employee.tipped_hours || 0;
  const nonTipped = employee.non_tipped_hours || 0;
  const total = tipped + nonTipped;
  const nonTippedPct = (nonTipped / total) * 100;

  if (nonTippedPct <= 20) return null;

  const tipCreditRate = employee.tip_credit_rate || 0;
  const currentYear = new Date().getFullYear();
  const minWage = getMinWageForState(state as SupportedState, currentYear) ?? (state === "CA" ? 16.9 : 7.25);
  const excess = nonTipped - total * 0.2;
  const shortfall = excess * (minWage - tipCreditRate);
  const owed = Math.round(shortfall * 100) / 100;

  if (owed <= 0) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "dual_jobs_split_rate",
    severity: "critical",
    description: `${nonTippedPct.toFixed(1)}% non-tipped work (>${20}%). 80/20 rule violated. Owed: $${owed.toFixed(2)}.`,
    law_citation: "DOL Opinion FLSA2018-27",
    penalty_estimate: `$${owed.toFixed(2)} + 2x liquidated damages`,
    current_value: `${nonTippedPct.toFixed(1)}% non-tipped`,
    required_value: "<20% non-tipped work",
    suggested_fix: `Pay $${owed.toFixed(2)}. Restructure: reduce non-tipped duties <20% or pay full min wage.`,
    combo_violations: ["tip_credit_abuse"],
    industry_context:
      "CRITICAL in restaurants. Servers doing excessive side work.",
    detected_loopholes: [],
  };
}

export function checkTipCreditNotice(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (
    !employee.classification?.toLowerCase().includes("tipped") &&
    !employee.tips_received
  ) {
    return null;
  }

  const hourlyRate = employee.hourly_rate || 0;
  const currentYear = new Date().getFullYear();
  const minWage = getMinWageForState(state as SupportedState, currentYear) ?? (state === "CA" ? 16.9 : 7.25);
  if (hourlyRate >= minWage) return null;

  if (employee.tip_credit_notice_provided === true) return null;

  const tipCredit = minWage - hourlyRate;
  const owed = Math.round(tipCredit * (employee.hours_worked || 0) * 100) / 100;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "tip_credit_notice",
    severity: "critical",
    description: `Tip credit $${tipCredit.toFixed(2)}/hr used without notice. ILLEGAL. Full min wage owed: $${owed.toFixed(2)}.`,
    law_citation: "FLSA §203(m)",
    penalty_estimate: `$${owed.toFixed(2)} + 2x liquidated damages`,
    current_value: `Tip credit, no notice`,
    required_value: "Written tip credit notice required",
    suggested_fix: `Pay $${owed.toFixed(2)}. Create written tip credit notice. Have employees sign.`,
    combo_violations: ["tip_credit_abuse"],
    industry_context: "CRITICAL: Restaurants must provide notice at hire.",
    detected_loopholes: [],
  };
}

export function checkVacationPayoutAtTermination(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.termination_date || !employee.accrued_vacation_hours) {
    return null;
  }

  const accruedHours = employee.accrued_vacation_hours || 0;
  const paidOutHours = employee.vacation_payout_hours || 0;
  const shortfall = Math.max(0, accruedHours - paidOutHours);

  if (state !== "CA" && !employee.vacation_payout_policy_requires_payout) {
    return null;
  }

  if (shortfall < 0.1) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const owedPay = Math.round(shortfall * hourlyRate * 100) / 100;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "vacation_payout_at_termination",
    severity: state === "CA" ? "critical" : "high",
    description: `Accrued vacation not paid at termination: ${accruedHours} hrs accrued, ${paidOutHours} hrs paid. Owed: ${shortfall.toFixed(1)} hrs ($${owedPay.toFixed(2)}).`,
    law_citation:
      state === "CA"
        ? "CA Labor Code §227.3"
        : "Company vacation policy / State law",
    penalty_estimate: `$${owedPay.toFixed(2)}${state === "CA" ? " + waiting time penalties" : ""}`,
    current_value: `${paidOutHours} hrs paid`,
    required_value: `${accruedHours} hrs owed`,
    suggested_fix: `Pay $${owedPay.toFixed(2)} (${shortfall.toFixed(1)} hrs × $${hourlyRate.toFixed(2)}/hr). ${state === "CA" ? "CA: Vacation is wages - must pay out." : "Review vacation payout policy."}`,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkSplitShiftPremium(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (state !== "CA") return null;

  if (
    !employee.work_schedule ||
    employee.work_schedule.length === 0 ||
    !employee.shift_start_time ||
    !employee.shift_end_time
  ) {
    return null;
  }

  const shiftStart = new Date(employee.shift_start_time);
  const shiftEnd = new Date(employee.shift_end_time);
  const splitShift = employee.split_shift || false;

  if (!splitShift) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const currentYear = new Date().getFullYear();
  const minWage = getMinWageForState(state as SupportedState, currentYear) ?? 16.9;

  // Split shift premium is 1 hour of minimum wage
  const premiumOwed = minWage;
  const providedPremium = employee.split_shift_premium || 0;
  const shortfall = Math.max(0, premiumOwed - providedPremium);

  if (shortfall < 0.01) return null;

  const deadline = generatePaymentDeadline();

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "split_shift_premium",
    severity: "high",
    description: `Split shift worked but proper split shift premium of $${minWage.toFixed(2)} not paid. Premium shortfall: $${shortfall.toFixed(2)}.`,
    law_citation: "CA IWC Wage Orders §4(C)",
    penalty_estimate: `$${shortfall.toFixed(2)} in premium pay`,
    current_value: `$${providedPremium.toFixed(2)} premium paid`,
    required_value: `$${premiumOwed.toFixed(2)} split shift premium`,
    suggested_fix: `Pay split shift premium shortfall of $${shortfall.toFixed(2)} by ${deadline}. Ensure split shift premium is paid when shift is split and rate does not exceed min wage.`,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

export function checkCashAdvanceLoanDeductions(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (!employee.loan_repayment && !employee.cash_advance_deduction) {
    return null;
  }

  const deduction =
    (employee.loan_repayment || 0) + (employee.cash_advance_deduction || 0);
  if (deduction === 0) return null;

  const hourlyRate =
    employee.hourly_rate ||
    (employee.gross_pay || 0) / (employee.hours_worked || 1);
  const currentYear = new Date().getFullYear();
  const minWage = getMinWageForState(state as SupportedState, currentYear) ?? (state === "CA" ? 16.9 : 7.25);
  const netRate = hourlyRate - deduction / (employee.hours_worked || 1);
  const belowMin = netRate < minWage;

  const interestRate = employee.loan_interest_rate || 0;
  const excessiveInterest = interestRate > 10; // >10% APR is questionable

  if (!belowMin && !excessiveInterest) return null;

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "cash_advance_loan_deductions",
    severity: belowMin ? "critical" : "medium",
    description: `Loan/advance deduction of $${deduction.toFixed(2)} violates rules: ${belowMin ? "reduces net wage below minimum wage" : ""} ${excessiveInterest ? `excessive interest rate of ${interestRate}%` : ""}.`,
    law_citation: state === "CA" ? "CA Labor Code §224" : "FLSA rules",
    penalty_estimate: `$${deduction.toFixed(2)} reimbursement + penalties`,
    current_value: `Net rate after loan: $${netRate.toFixed(2)}/hr, Interest: ${interestRate}%`,
    required_value: `Net rate >= $${minWage.toFixed(2)}/hr, Interest <= 10%`,
    suggested_fix: `Reimburse deduction or adjust repayment schedule. Limit interest rate.`,
    combo_violations: belowMin ? ["minimum_wage"] : [],
    industry_context: null,
    detected_loopholes: [],
  };
}

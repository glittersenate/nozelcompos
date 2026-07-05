import type { ComplianceRule } from "../types";
import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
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
} from "./engine";
import { normalizeState } from "../../ca-rules";

export const DeductionsRule: ComplianceRule = {
  name: "deductions",
  description: "Validates deductions, tips, cost reimbursements, split shifts, reporting time, and other premium pays.",
  state: "CA",
  severity: "high",
  citations: ["CA Labor Code §221", "CA Labor Code §2802", "CA Labor Code §204", "CA Labor Code §227.3", "FLSA §203(m)"],
  confidence: 95,
  run(employee: EmployeeRecord): ViolationResult[] {
    const violations: ViolationResult[] = [];
    const state = normalizeState(employee.location || "");

    const deductions = checkIllegalWageDeductions(employee, state);
    if (deductions) violations.push(deductions);

    const tips = checkTipPoolingWithManagers(employee, state);
    if (tips) violations.push(tips);

    const reportingTime = checkReportingTimePay(employee, state);
    if (reportingTime) violations.push(reportingTime);

    const onCall = checkOnCallPay(employee, state);
    if (onCall) violations.push(onCall);

    const callIn = checkCallInCallBackPay(employee, state);
    if (callIn) violations.push(callIn);

    const frequency = checkPayFrequency(employee, state);
    if (frequency) violations.push(frequency);

    const uniform = checkUniformEquipmentCosts(employee, state);
    if (uniform) violations.push(uniform);

    const dualJobs = checkDualJobsSplitRate(employee, state);
    if (dualJobs) violations.push(dualJobs);

    const tipNotice = checkTipCreditNotice(employee, state);
    if (tipNotice) violations.push(tipNotice);

    const vacation = checkVacationPayoutAtTermination(employee, state);
    if (vacation) violations.push(vacation);

    const splitShift = checkSplitShiftPremium(employee, state);
    if (splitShift) violations.push(splitShift);

    const loan = checkCashAdvanceLoanDeductions(employee, state);
    if (loan) violations.push(loan);

    const spreadOfHours = checkSpreadOfHoursPay(employee, state);
    if (spreadOfHours) violations.push(spreadOfHours);

    const onCallRestrictions = checkOnCallPayRestrictions(employee, state);
    if (onCallRestrictions) violations.push(onCallRestrictions);

    return violations;
  }
};

export {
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
};

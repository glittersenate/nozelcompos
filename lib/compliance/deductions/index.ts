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

export const DeductionsRule: ComplianceRule = {
  name: "deductions",
  description: "Validates deductions, tips, cost reimbursements, split shifts, reporting time, and other premium pays.",
  state: "CA",
  severity: "high",
  citations: ["CA Labor Code §221", "CA Labor Code §2802", "CA Labor Code §204", "CA Labor Code §227.3", "FLSA §203(m)"],
  confidence: 95,
  run(employee: EmployeeRecord): ViolationResult[] {
    const violations: ViolationResult[] = [];

    const deductions = checkIllegalWageDeductions(employee, "CA");
    if (deductions) violations.push(deductions);

    const tips = checkTipPoolingWithManagers(employee, "CA");
    if (tips) violations.push(tips);

    const reportingTime = checkReportingTimePay(employee, "CA");
    if (reportingTime) violations.push(reportingTime);

    const onCall = checkOnCallPay(employee, "CA");
    if (onCall) violations.push(onCall);

    const callIn = checkCallInCallBackPay(employee, "CA");
    if (callIn) violations.push(callIn);

    const frequency = checkPayFrequency(employee, "CA");
    if (frequency) violations.push(frequency);

    const uniform = checkUniformEquipmentCosts(employee, "CA");
    if (uniform) violations.push(uniform);

    const dualJobs = checkDualJobsSplitRate(employee, "CA");
    if (dualJobs) violations.push(dualJobs);

    const tipNotice = checkTipCreditNotice(employee, "CA");
    if (tipNotice) violations.push(tipNotice);

    const vacation = checkVacationPayoutAtTermination(employee, "CA");
    if (vacation) violations.push(vacation);

    const splitShift = checkSplitShiftPremium(employee, "CA");
    if (splitShift) violations.push(splitShift);

    const loan = checkCashAdvanceLoanDeductions(employee, "CA");
    if (loan) violations.push(loan);

    const spreadOfHours = checkSpreadOfHoursPay(employee, "CA");
    if (spreadOfHours) violations.push(spreadOfHours);

    const onCallRestrictions = checkOnCallPayRestrictions(employee, "CA");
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

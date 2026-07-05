import type { ComplianceRule } from "../types";
import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import {
  checkPaidSickLeaveViolations,
  checkDomesticWorkerProtections,
  checkMinorWorkerViolations,
  checkShiftDifferentialUnderpayment,
  checkTimeRecordFalsification,
  checkBereavementFamilyLeaveViolations,
  checkHazardPayCompliance,
} from "./engine";
import { normalizeState } from "../../ca-rules";

export const SickLeaveRule: ComplianceRule = {
  name: "sick-leave",
  description: "Validates paid sick leave, domestic worker, minor worker, bereavement/family leave, and shift differential compliance.",
  state: "CA",
  severity: "high",
  citations: ["CA Labor Code §246", "CA Labor Code §2068", "FLSA §203(l)"],
  confidence: 95,
  run(employee: EmployeeRecord): ViolationResult[] {
    const violations: ViolationResult[] = [];
    const state = normalizeState(employee.location || "");

    const sickLeave = checkPaidSickLeaveViolations(employee, state);
    if (sickLeave) violations.push(sickLeave);

    const domestic = checkDomesticWorkerProtections(employee, state);
    if (domestic) violations.push(domestic);

    const minor = checkMinorWorkerViolations(employee, state);
    if (minor) violations.push(minor);

    const bereavement = checkBereavementFamilyLeaveViolations(employee, state);
    if (bereavement) violations.push(bereavement);

    const shift = checkShiftDifferentialUnderpayment(employee, state);
    if (shift) violations.push(shift);

    const timeRecord = checkTimeRecordFalsification(employee, state);
    if (timeRecord) violations.push(timeRecord);

    const hazardPay = checkHazardPayCompliance(employee, state, new Date().getFullYear());
    if (hazardPay) violations.push(hazardPay);

    return violations;
  }
};

export {
  checkPaidSickLeaveViolations,
  checkDomesticWorkerProtections,
  checkMinorWorkerViolations,
  checkShiftDifferentialUnderpayment,
  checkTimeRecordFalsification,
  checkBereavementFamilyLeaveViolations,
  checkHazardPayCompliance,
};


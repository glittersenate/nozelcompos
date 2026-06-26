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

export const SickLeaveRule: ComplianceRule = {
  name: "sick-leave",
  description: "Validates paid sick leave, domestic worker, minor worker, bereavement/family leave, and shift differential compliance.",
  state: "CA",
  severity: "high",
  citations: ["CA Labor Code §246", "CA Labor Code §2068", "FLSA §203(l)"],
  confidence: 95,
  run(employee: EmployeeRecord): ViolationResult[] {
    const violations: ViolationResult[] = [];

    const sickLeave = checkPaidSickLeaveViolations(employee, "CA");
    if (sickLeave) violations.push(sickLeave);

    const domestic = checkDomesticWorkerProtections(employee, "CA");
    if (domestic) violations.push(domestic);

    const minor = checkMinorWorkerViolations(employee, "CA");
    if (minor) violations.push(minor);

    const bereavement = checkBereavementFamilyLeaveViolations(employee, "CA");
    if (bereavement) violations.push(bereavement);

    const shift = checkShiftDifferentialUnderpayment(employee, "CA");
    if (shift) violations.push(shift);

    const timeRecord = checkTimeRecordFalsification(employee, "CA");
    if (timeRecord) violations.push(timeRecord);

    const hazardPay = checkHazardPayCompliance(employee, "CA", new Date().getFullYear());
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


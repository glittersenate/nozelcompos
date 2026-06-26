import type { ComplianceRule } from "../types";
import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import {
  checkOvertimeViolation,
  check7thDayViolation,
  checkAlternativeWorkweek,
  checkFluctuatingWorkweek,
  checkMandatoryOvertimeLimits,
  checkAgriculturalOvertimeThresholds,
} from "./engine";

export const OvertimeRule: ComplianceRule = {
  name: "overtime",
  description: "Validates overtime compliance under daily, weekly, alternative, fluctuating workweek, and mandatory limits.",
  state: "CA",
  severity: "high",
  citations: ["CA Labor Code §510(a)", "CA Labor Code §511", "CA Labor Code §1182.14", "29 CFR §778.114", "CA Labor Code §857"],
  confidence: 95,
  run(employee: EmployeeRecord): ViolationResult[] {
    const violations: ViolationResult[] = [];

    const ot = checkOvertimeViolation(employee, "CA");
    if (ot) violations.push(ot);

    const has7thDay = violations.some(v => v.violation_type === "overtime_7th_day");
    if (!has7thDay) {
      const seventhDay = check7thDayViolation(employee, "CA");
      if (seventhDay) violations.push(seventhDay);
    }

    const aww = checkAlternativeWorkweek(employee, "CA");
    if (aww) violations.push(aww);

    const fww = checkFluctuatingWorkweek(employee, "CA");
    if (fww) violations.push(fww);

    const limits = checkMandatoryOvertimeLimits(employee, "CA");
    if (limits) violations.push(limits);

    const ag = checkAgriculturalOvertimeThresholds(employee, "CA");
    if (ag) violations.push(ag);

    return violations;
  }
};

export {
  checkOvertimeViolation,
  check7thDayViolation,
  checkAlternativeWorkweek,
  checkFluctuatingWorkweek,
  checkMandatoryOvertimeLimits,
  checkAgriculturalOvertimeThresholds,
};

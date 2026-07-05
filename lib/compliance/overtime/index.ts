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
import { normalizeState } from "../../ca-rules";

export const OvertimeRule: ComplianceRule = {
  name: "overtime",
  description: "Validates overtime compliance under daily, weekly, alternative, fluctuating workweek, and mandatory limits.",
  state: "CA",
  severity: "high",
  citations: ["CA Labor Code §510(a)", "CA Labor Code §511", "CA Labor Code §1182.14", "29 CFR §778.114", "CA Labor Code §857"],
  confidence: 95,
  run(employee: EmployeeRecord): ViolationResult[] {
    const violations: ViolationResult[] = [];
    const state = normalizeState(employee.location || "");

    const ot = checkOvertimeViolation(employee, state);
    if (ot) violations.push(ot);

    const has7thDay = violations.some(v => v.violation_type === "overtime_7th_day");
    if (!has7thDay) {
      const seventhDay = check7thDayViolation(employee, state);
      if (seventhDay) violations.push(seventhDay);
    }

    const aww = checkAlternativeWorkweek(employee, state);
    if (aww) violations.push(aww);

    const fww = checkFluctuatingWorkweek(employee, state);
    if (fww) violations.push(fww);

    const limits = checkMandatoryOvertimeLimits(employee, state);
    if (limits) violations.push(limits);

    const ag = checkAgriculturalOvertimeThresholds(employee, state);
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

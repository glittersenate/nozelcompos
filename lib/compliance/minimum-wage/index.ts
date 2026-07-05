import type { ComplianceRule } from "../types";
import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import { checkMinWageViolation, checkCityCountyMinimumWageOverrides, checkPrevailingWage } from "./engine";
import { normalizeState } from "../../ca-rules";

export const MinimumWageRule: ComplianceRule = {
  name: "minimum-wage",
  description: "Validates minimum wage compliance against state and local ordinances.",
  state: "CA",
  severity: "critical",
  citations: ["CA Labor Code §1182.12", "Local Municipal Wage Ordinances"],
  confidence: 95,
  run(employee: EmployeeRecord): ViolationResult[] {
    const violations: ViolationResult[] = [];
    const state = normalizeState(employee.location || "");
    const minWageViolation = checkMinWageViolation(employee, state, new Date().getFullYear());
    if (minWageViolation) violations.push(minWageViolation);

    const cityOverride = checkCityCountyMinimumWageOverrides(employee, state);
    if (cityOverride) violations.push(cityOverride);

    const prevailingWage = checkPrevailingWage(employee, state);
    if (prevailingWage) violations.push(prevailingWage);

    return violations;
  }
};

export { checkMinWageViolation, checkCityCountyMinimumWageOverrides, checkPrevailingWage };

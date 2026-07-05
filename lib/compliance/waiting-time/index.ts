import type { ComplianceRule } from "../types";
import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import { checkFinalWagesTiming } from "./engine";
import { normalizeState } from "../../ca-rules";

export const WaitingTimeRule: ComplianceRule = {
  name: "waiting-time",
  description: "Validates compliance with CA Labor Code final payment timing requirements and waiting time penalties.",
  state: "CA",
  severity: "critical",
  citations: ["CA Labor Code §201", "CA Labor Code §202", "CA Labor Code §203"],
  confidence: 95,
  run(employee: EmployeeRecord): ViolationResult[] {
    const violations: ViolationResult[] = [];
    const state = normalizeState(employee.location || "");
    const waitingTime = checkFinalWagesTiming(employee, state);
    if (waitingTime) violations.push(waitingTime);
    return violations;
  }
};

export { checkFinalWagesTiming };

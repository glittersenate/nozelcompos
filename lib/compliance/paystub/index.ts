import type { ComplianceRule } from "../types";
import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import { checkPaystubRequirements } from "./engine";
import { normalizeState } from "../../ca-rules";

export const PaystubRule: ComplianceRule = {
  name: "paystub",
  description: "Validates paystub wage statement compliance under CA Labor Code §226(a).",
  state: "CA",
  severity: "medium",
  citations: ["CA Labor Code §226(a)"],
  confidence: 95,
  run(employee: EmployeeRecord): ViolationResult[] {
    const violations: ViolationResult[] = [];
    const state = normalizeState(employee.location || "");
    const paystub = checkPaystubRequirements(employee, state);
    if (paystub) violations.push(paystub);
    return violations;
  }
};

export { checkPaystubRequirements };

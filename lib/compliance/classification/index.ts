import type { ComplianceRule } from "../types";
import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import {
  checkExemptClassification,
  checkPieceRateCompliance,
  checkPieceRateRestBreakCompliance,
} from "./engine";
import { normalizeState } from "../../ca-rules";

export const ClassificationRule: ComplianceRule = {
  name: "classification",
  description: "Validates classification compliance (exempt salary & duties tests, piece-rate requirements).",
  state: "CA",
  severity: "high",
  citations: ["CA Labor Code §515", "CA Labor Code §226.2"],
  confidence: 95,
  run(employee: EmployeeRecord): ViolationResult[] {
    const violations: ViolationResult[] = [];
    const state = normalizeState(employee.location || "");

    const exempt = checkExemptClassification(employee, state, new Date().getFullYear());
    if (exempt) violations.push(exempt);

    const pieceRateMin = checkPieceRateCompliance(employee, state, new Date().getFullYear());
    if (pieceRateMin) violations.push(pieceRateMin);

    const pieceRateRest = checkPieceRateRestBreakCompliance(employee, state);
    if (pieceRateRest) violations.push(pieceRateRest);

    return violations;
  }
};

export {
  checkExemptClassification,
  checkPieceRateCompliance,
  checkPieceRateRestBreakCompliance,
};

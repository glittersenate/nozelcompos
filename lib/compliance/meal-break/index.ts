import type { ComplianceRule } from "../types";
import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import {
  checkMealRestBreakViolation,
  checkSecondMealPeriod,
  checkAutoDeductMealBreaks,
  checkMealBreakTiming,
} from "./engine";

export const MealBreakRule: ComplianceRule = {
  name: "meal-break",
  description: "Validates meal and rest break periods, second meal periods, auto-deduction violations, and break timing.",
  state: "CA",
  severity: "high",
  citations: ["CA Labor Code §512", "CA Labor Code §226.7", "Brinker Restaurant Corp. v. DLSE"],
  confidence: 95,
  run(employee: EmployeeRecord): ViolationResult[] {
    const violations: ViolationResult[] = [];

    const meal = checkMealRestBreakViolation(employee, "CA");
    if (meal) violations.push(meal);

    const secondMeal = checkSecondMealPeriod(employee, "CA");
    if (secondMeal) violations.push(secondMeal);

    const autoDeduct = checkAutoDeductMealBreaks(employee, "CA");
    if (autoDeduct) violations.push(autoDeduct);

    const timing = checkMealBreakTiming(employee, "CA");
    if (timing) violations.push(timing);

    return violations;
  }
};

export {
  checkMealRestBreakViolation,
  checkSecondMealPeriod,
  checkAutoDeductMealBreaks,
  checkMealBreakTiming,
};

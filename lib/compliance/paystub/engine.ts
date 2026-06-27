import type { EmployeeRecord } from "../../csv-parser";
import type { ViolationResult } from "../../compliance-analyzer";
import { CA_PAYSTUB_REQUIRED_FIELDS } from "./fields";
import { generatePaymentDeadline } from "../shared/citations";

export function checkPaystubRequirements(
  employee: EmployeeRecord,
  state: string,
): ViolationResult | null {
  if (state !== "CA") return null;

  const hasPaystubData = employee.paystub_provided !== undefined;
  const allLabels = CA_PAYSTUB_REQUIRED_FIELDS.map((f) => f.label).join(", ");

  if (!hasPaystubData) {
    return {
      employee_name: employee.name || "Unknown",
      violation_type: "paystub_violation",
      severity: "low", // Muted severity for missing validation evidence
      description: `Unable to verify paystub compliance. Sample paystub not provided for review.`,
      law_citation: "CA Labor Code §226(a)",
      penalty_estimate: "Potential statutory exposure: Up to $4,000 maximum per employee. Evidence required: Sample paystub not provided.",
      current_value: "Unable to determine compliance (missing evidence)",
      required_value: allLabels,
      suggested_fix: `1. Review employee paystubs to ensure they contain: ${allLabels}.\n2. Confirm that all active hourly rates and hours worked at each rate are explicitly itemized.\n3. Implement a compliance audit of payroll statements generated for the past 3 years.`,
      combo_violations: [],
      industry_context: null,
      detected_loopholes: [],
    };
  }

  const paystubFields = employee.paystub_fields || {};
  let targetFields = [...CA_PAYSTUB_REQUIRED_FIELDS];

  // For piece-rate employees (employee.pay_type !== "piece_rate"), skip the piece_rate_units check
  if (employee.pay_type !== "piece_rate") {
    targetFields = targetFields.filter((f) => f.key !== "piece_rate_units");
  }

  const missingFields = targetFields
    .filter((field) => !paystubFields[field.key])
    .map((field) => field.label);

  if (missingFields.length === 0) return null; // Compliant

  // Determine penalty: isFirstViolation: check if employee.paystub_fields is entirely absent/empty -> $50; otherwise $100
  const isFirstViolation = Object.keys(paystubFields).length === 0;
  const penaltyAmount = isFirstViolation ? 50 : 100;

  const deadline = generatePaymentDeadline();

  return {
    employee_name: employee.name || "Unknown",
    violation_type: "paystub_violation",
    severity: "medium",
    description: `Paystub missing required fields: ${missingFields.join(", ")}. ${state} law requires detailed wage statements.`,
    law_citation: "CA Labor Code §226(a)",
    penalty_estimate: `$${penaltyAmount} per pay period (max $4,000/employee) + attorney fees under CA Labor Code §226(e)`,
    current_value: `Paystub provided with fields: ${Object.keys(paystubFields).join(", ")}`,
    required_value: targetFields.map((f) => f.label).join(", "),
    suggested_fix: `1. Immediately update paystub template to include: ${missingFields.join(", ")}.\n2. Re-issue corrected paystubs for ${employee.name || "[Employee Name]"} for past 3 years by ${deadline}.\n3. CA allows private right of action - employees can sue for violations.\n4. Audit all employee paystubs for compliance.\n5. Configure payroll software to auto-generate compliant paystubs.`,
    combo_violations: [],
    industry_context: null,
    detected_loopholes: [],
  };
}

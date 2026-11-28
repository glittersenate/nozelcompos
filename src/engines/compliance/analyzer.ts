/**
 * India compliance engine.
 *
 * Pure, deterministic analysis over uploaded payroll records. No DB, no LLM,
 * no UI. The app layer calls this through `lib/compliance-analyzer.ts`.
 */
import type {
  ComplianceEngineResult,
  ComplianceViolation,
  EmployeePayrollRecord,
  ViolationSeverity,
} from "./types";
import { calculatePfContribution } from "./rates/pf";
import { calculateEsiContribution } from "./rates/esi";
import { calculateGratuityAccrual } from "./rates/gratuity";
import { calculateMinimumBonus } from "./rates/bonus";
import { calculateTds } from "./rates/tds";
import { getMinimumWage } from "./rates/minimum-wages";

function money(value: number): string {
  return `₹${value.toFixed(2)}`;
}

function violation(params: {
  employee: EmployeePayrollRecord;
  type: string;
  severity: ViolationSeverity;
  description: string;
  citation: string;
  due: number;
  paid: number;
  fix: string;
}): ComplianceViolation {
  const shortfall = Math.round((params.due - params.paid) * 100) / 100;
  return {
    employee_name: params.employee.employee_name || "Unknown",
    violation_type: params.type,
    severity: params.severity,
    description: params.description,
    law_citation: params.citation,
    penalty_estimate: shortfall > 0 ? `${money(shortfall)} payable` : null,
    current_value: `Paid ${money(params.paid)}`,
    required_value: `Due ${money(params.due)}`,
    suggested_fix: params.fix,
    due_amount: params.due,
    paid_amount: params.paid,
    shortfall,
    combo_violations: [],
  };
}

export function analyzeEmployee(record: EmployeePayrollRecord): ComplianceViolation[] {
  const violations: ComplianceViolation[] = [];
  const gross = record.gross_pay ?? 0;
  const basicPlusDa =
    (record.basic_wage ?? 0) + (record.dearness_allowance ?? 0) || gross * 0.5;

  // Provident Fund
  const pf = calculatePfContribution(basicPlusDa);
  const pfPaid = record.pf_deducted ?? 0;
  if (pf.employee > pfPaid + 0.01) {
    violations.push(
      violation({
        employee: record,
        type: "pf_shortfall",
        severity: "high",
        description: `Employee PF deduction is below the statutory contribution on basic + DA of ${money(basicPlusDa)}.`,
        citation: pf.citation,
        due: pf.employee,
        paid: pfPaid,
        fix: `Deduct ${money(pf.employee - pfPaid)} additional PF and remit the employer share of ${money(pf.employer)} to EPFO.`,
      }),
    );
  }

  // Employee State Insurance
  const esi = calculateEsiContribution(gross);
  const esiPaid = record.esi_deducted ?? 0;
  if (esi.covered && esi.employee > esiPaid + 0.01) {
    violations.push(
      violation({
        employee: record,
        type: "esi_shortfall",
        severity: "high",
        description: `ESI deduction is below the statutory employee contribution on gross wages of ${money(gross)}.`,
        citation: esi.citation,
        due: esi.employee,
        paid: esiPaid,
        fix: `Deduct ${money(esi.employee - esiPaid)} additional ESI and remit the employer share of ${money(esi.employer)} to ESIC.`,
      }),
    );
  }

  // TDS (slab data must be populated before this produces results)
  const tdsMonthly = Math.round((calculateTds(gross * 12) / 12) * 100) / 100;
  const tdsPaid = record.tds_deducted ?? 0;
  if (tdsMonthly > tdsPaid + 0.01) {
    violations.push(
      violation({
        employee: record,
        type: "tds_shortfall",
        severity: "medium",
        description: "TDS deducted is below the estimated monthly liability under Section 192.",
        citation: "Income Tax Act, 1961 — Section 192",
        due: tdsMonthly,
        paid: tdsPaid,
        fix: "Recalculate TDS using the applicable assessment-year slabs and deposit the shortfall.",
      }),
    );
  }

  // Gratuity accrual (only when the sheet reports a gratuity figure)
  if (record.gratuity_paid !== undefined) {
    const gratuity = calculateGratuityAccrual(basicPlusDa);
    if (gratuity.monthlyAccrual > record.gratuity_paid + 0.01) {
      violations.push(
        violation({
          employee: record,
          type: "gratuity_shortfall",
          severity: "medium",
          description: "Reported gratuity accrual is below the statutory monthly estimate.",
          citation: gratuity.citation,
          due: gratuity.monthlyAccrual,
          paid: record.gratuity_paid,
          fix: "Accrue gratuity at the statutory monthly rate and maintain a gratuity register.",
        }),
      );
    }
  }

  // Statutory bonus (only when the sheet reports a bonus figure)
  if (record.bonus_paid !== undefined) {
    const bonusDue = calculateMinimumBonus(gross);
    if (bonusDue > record.bonus_paid + 0.01) {
      violations.push(
        violation({
          employee: record,
          type: "bonus_shortfall",
          severity: "medium",
          description: "Bonus paid is below the statutory minimum.",
          citation: "Payment of Bonus Act, 1965 — Section 5",
          due: bonusDue,
          paid: record.bonus_paid,
          fix: "Pay the difference between the statutory minimum bonus and the amount already paid.",
        }),
      );
    }
  }

  // Minimum wages (only when a state rate has been configured)
  const minimum = getMinimumWage(record.state, record.city);
  if (minimum && gross > 0 && gross < minimum.monthlyWage) {
    violations.push({
      employee_name: record.employee_name || "Unknown",
      violation_type: "minimum_wage",
      severity: "critical",
      description: `Gross wages of ${money(gross)} are below the notified minimum wage of ${money(minimum.monthlyWage)} for ${minimum.state}.`,
      law_citation: minimum.citation,
      penalty_estimate: `${money(minimum.monthlyWage - gross)} per month`,
      current_value: money(gross),
      required_value: money(minimum.monthlyWage),
      suggested_fix: "Increase wages to the notified minimum and pay arrears for the affected period.",
      due_amount: minimum.monthlyWage,
      paid_amount: gross,
      shortfall: Math.round((minimum.monthlyWage - gross) * 100) / 100,
      combo_violations: [],
    });
  }

  return violations;
}

export function analyzePayroll(records: EmployeePayrollRecord[]): ComplianceEngineResult {
  const violations = records.flatMap(analyzeEmployee);
  return {
    violations,
    employeesAnalyzed: records.length,
    checkedAt: new Date().toISOString(),
  };
}

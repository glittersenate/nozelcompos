import type { EmployeeRecord } from "../csv-parser";
import type { ViolationResult } from "../compliance-analyzer";

export interface ComplianceRule {
  name: string;
  description: string;
  state: "CA"; // CA-only compliance engine
  severity: "critical" | "high" | "medium" | "low";
  run(employee: EmployeeRecord): ViolationResult[];
  citations: string[];
  confidence: number; // 0-100
}

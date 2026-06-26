import type { EmployeeRecord } from "../csv-parser";
import type { ViolationResult } from "../compliance-analyzer";

export interface ComplianceRule {
  name: string;
  description: string;
  state: "CA"; // Future: "NV" | "TX" | etc.
  severity: "critical" | "high" | "medium" | "low";
  run(employee: EmployeeRecord): ViolationResult[];
  citations: string[];
  confidence: number; // 0-100
}

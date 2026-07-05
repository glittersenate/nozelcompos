import type { EmployeeRecord } from "../csv-parser";
import type { ViolationResult } from "../compliance-analyzer";

export type SupportedState = "CA" | "NY" | "OH" | "PA";

export interface ComplianceRule {
  name: string;
  description: string;
  state: SupportedState; // Supported states for compliance engine
  severity: "critical" | "high" | "medium" | "low";
  run(employee: EmployeeRecord): ViolationResult[];
  citations: string[];
  confidence: number; // 0-100
}

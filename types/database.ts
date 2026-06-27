// Import ParsedIntent type from copilot module
import type { ParsedIntent } from "@/lib/copilot/intent-parser";

export type SubscriptionStatus = "trial" | "active" | "expired" | "admin";
export type ViolationSeverity = "critical" | "high" | "medium" | "low";
export type TempUploadStatus = "pending" | "corrected" | "uploaded" | "expired";

export interface TempUpload {
  id: string;
  user_id: string;
  file_name: string;
  raw_csv_content: string;
  parsed_data: Record<string, any>[]; // EmployeeRecord[]
  data_issues: {
    negativePayRows: number[];
    missingNameRows: number[];
    invalidHoursRows: number[];
    partialRows: number[];
    anomalies: string[];
    suggestedCalculations?: Array<{
      rowIndex: number;
      field: string;
      suggested: number;
      derivation: string;
    }>;
  };
  suggested_mappings: Record<string, string>;
  warnings: string[];
  status: TempUploadStatus;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export type TempUploadInsert = Omit<
  TempUpload,
  "id" | "created_at" | "updated_at"
>;

export interface User {
  id: string;
  email: string;
  name: string | null;
  trial_started_at: string | null;
  trial_checks_used: number;
  subscription_status: SubscriptionStatus;
  dodo_payment_id: string | null;
  email_notifications_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface ComplianceCheck {
  id: string;
  user_id: string;
  file_name: string;
  total_employees: number;
  violations_found: number;
  compliance_score: number | null;
  risk_score: number | null;
  processing_time_seconds: number | null;
  raw_data: Record<string, any> | null;
  violations: Record<string, any> | null;
  batch_id: string | null;
  progress_percentage: number;
  current_employee_index: number;
  current_phase: string | null;
  phase_details: Record<string, any> | null;
  created_at: string;
}

export interface Violation {
  id: string;
  check_id: string;
  employee_name: string;
  violation_type: string;
  severity: ViolationSeverity;
  description: string;
  law_citation: string | null;
  penalty_estimate: string | null;
  current_value: string | null;
  required_value: string | null;
  suggested_fix: string | null;
  combo_violations: string[] | null;
  industry_context: string | null;
  resolved: boolean;
  created_at: string;
}

export interface ChatSession {
  id: string;
  user_id: string;
  analysis_id: string | null;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  chat_session_id: string;
  role: "user" | "assistant";
  content: string;
  citations: Array<{ title: string; url: string; snippet: string }>;
  file_urls: string[] | null;
  // Copilot metadata schemas:
  // {
  //   copilot: boolean;
  //   actionId: string;
  //   preview: CorrectionPreview;
  //   intent: ParsedIntent;
  // }
  // {
  //   downloads: {
  //     csv?: { content: string; filename: string; mimeType: string };
  //     emails?: { content: string; filename: string; mimeType: string };
  //   };
  // }
  metadata: Record<string, any> | null;
  created_at: string;
}

export type UserInsert = Omit<User, "created_at" | "updated_at">;
export type ComplianceCheckInsert = Omit<
  ComplianceCheck,
  | "id"
  | "created_at"
  | "compliance_score"
  | "risk_score"
  | "processing_time_seconds"
  | "progress_percentage"
  | "current_employee_index"
  | "current_phase"
  | "phase_details"
> & {
  progress_percentage?: number;
  current_employee_index?: number;
  current_phase?: string | null;
  phase_details?: Record<string, any> | null;
};
export type ViolationInsert = Omit<
  Violation,
  "id" | "created_at" | "resolved"
> & {
  resolved?: boolean;
};
export type ChatSessionInsert = Omit<
  ChatSession,
  "id" | "created_at" | "updated_at"
>;
export type ChatMessageInsert = Omit<ChatMessage, "id" | "created_at">;

export interface BatchUpload {
  id: string;
  user_id: string;
  total_files: number;
  completed_files: number;
  failed_files: number;
  status: "processing" | "completed" | "failed";
  created_at: string;
  updated_at: string;
}

export type BatchUploadInsert = Omit<
  BatchUpload,
  "id" | "created_at" | "updated_at"
>;

export type RateLimitTier = "free" | "pro" | "enterprise";

export interface ApiKey {
  id: string;
  user_id: string;
  key: string;
  name: string;
  rate_limit_tier: RateLimitTier;
  api_calls_count: number;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
  webhook_url: string | null;
}

export type ApiKeyInsert = Omit<ApiKey, "id" | "created_at" | "updated_at">;

export interface WebhookLog {
  id: string;
  api_key_id: string;
  check_id: string;
  webhook_url: string;
  payload: Record<string, any>;
  status: "pending" | "success" | "failed";
  attempts: number;
  last_attempt_at: string | null;
  response_status: number | null;
  response_body: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export type WebhookLogInsert = Omit<
  WebhookLog,
  "id" | "created_at" | "updated_at"
>;

export interface AnalysisCache {
  id: string;
  user_id: string;
  employee_fingerprint: string;
  employee_name: string;
  violations_detected: number;
  violation_types: string[];
  violation_severities: Record<string, ViolationSeverity>;
  severity_breakdown: Record<ViolationSeverity, number>;
  checked_by: "rules" | "ai";
  confidence_score: number;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export type AnalysisCacheInsert = Omit<
  AnalysisCache,
  "id" | "created_at" | "updated_at"
>;
export interface CompliancePattern {
  id: string;
  user_id: string;
  pattern_signature: string;
  state: string;
  hours_range: string;
  pay_range: string;
  classification: string;
  pay_type: string;
  violation_types: string[];
  severity_breakdown: Record<ViolationSeverity, number>;
  occurrence_count: number;
  accuracy_rate: number;
  total_predictions: number;
  correct_predictions: number;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
}

export type CompliancePatternInsert = Omit<
  CompliancePattern,
  "id" | "created_at" | "updated_at"
>;

export interface CorrectionFile {
  id: string;
  check_id: string;
  payroll_system: "gusto" | "rippling" | "adp" | "quickbooks" | "generic";
  total_corrections: number;
  total_adjustment_amount: number;
  downloaded_at: string;
  created_at: string;
}

export type CorrectionFileInsert = Omit<CorrectionFile, "id" | "created_at">;

export interface CopilotAction {
  id: string;
  user_id: string;
  analysis_id: string | null;
  command_text: string;
  parsed_intent: ParsedIntent; // Properly typed intent structure
  violations_count: number;
  total_adjustment_amount: number | null;
  action_taken: "csv_only" | "both" | "cancelled" | "preview_only" | null;
  created_at: string;
}

export type CopilotActionInsert = Omit<CopilotAction, "id" | "created_at">;

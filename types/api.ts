// Response types for public API
export interface ApiAnalyzeResponse {
  success: boolean;
  employee: {
    name: string;
    location: string;
  };
  violations: Array<{
    type: string;
    severity: string;
    description: string;
    law_citation: string | null;
    penalty_estimate: string | null;
    suggested_fix: string | null;
  }>;
  compliance_score: number;
  analysis_time_ms: number;
}

export interface ApiBatchResponse {
  success: boolean;
  batch_id: string;
  status: "processing" | "completed" | "failed";
  total_employees: number;
  estimated_completion_seconds?: number;
  status_url?: string;
  webhook_enabled?: boolean;
}

export interface ApiErrorResponse {
  error: string;
  details?: string;
  resetAt?: number; // For rate limit errors
}

export interface WebhookPayload {
  event: "batch.completed" | "batch.failed";
  batch_id: string;
  timestamp: string;
  data: {
    total_employees: number;
    violations_found: number;
    compliance_score: number;
    processing_time_seconds: number;
    status: "completed" | "failed";
    error?: string;
  };
}

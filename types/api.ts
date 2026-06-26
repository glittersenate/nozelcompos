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
  risk_score: number | null;
  analysis_time_ms: number;
  paga_exposure?: PAGAExposure;
}

export interface PAGAExposure {
  totalExposure: number;
  lwdaShare: number;        // 75% of total
  employeeShare: number;    // 25% of total
  byViolationType: Record<string, number>;
  statute_of_limitations_years: number;
  tolling_applicable: boolean;
  estimated_class_size: number;
}

export interface ApiBatchResponse {
  success: boolean;
  batch_id: string;
  status: "processing" | "completed" | "failed";
  total_employees: number;
  estimated_completion_seconds?: number;
  status_url?: string;
  poll_interval_seconds?: number;
  webhook_enabled?: boolean;
  progress_percentage?: number;
  current_phase?: string;
  employees_processed?: number;
  estimated_time_remaining_seconds?: number;
  risk_score?: number | null;
  paga_exposure?: PAGAExposure;
}

export interface ApiErrorResponse {
  error: string;
  details?: string;
  resetAt?: number; // For rate limit errors
}

export interface WebhookPayload {
  event: "batch.completed" | "batch.failed" | "batch.progress";
  batch_id: string;
  timestamp: string;
  data: {
    total_employees: number;
    analyzed_employees?: number;
    skipped_employees?: number;
    violations_found?: number;
    compliance_score?: number;
    risk_score?: number | null;
    processing_time_seconds?: number;
    status?: "completed" | "failed";
    error?: string;
    // Progress-specific fields
    progress_percentage?: number;
    current_phase?: string;
    employees_processed?: number;
    paga_exposure?: PAGAExposure;
  };
}

// ─── Correction Export Types ──────────────────────────────────────────────────

export interface CorrectionExportRequest {
  analysisId: string;
  payrollSystem: "gusto" | "rippling" | "adp" | "quickbooks" | "generic";
}

export interface CorrectionExportResponse {
  success: boolean;
  csv?: string;
  filename: string;
  system: string;
  totalCorrections: number;
  totalAmount: number;
  error?: string;
}

// Response types for the Nozel API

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
    progress_percentage?: number;
    current_phase?: string;
    employees_processed?: number;
  };
}

// ─── Correction Export Types ──────────────────────────────────────────────────

export type ExportFormat = "generic" | "csv";

export interface CorrectionExportRequest {
  analysisId: string;
  payrollSystem: ExportFormat;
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

export interface LawChunk {
  id: string;
  source: string;
  title: string;
  jurisdiction: string;
  state: string | null;
  city?: string | null;
  effective_date: string;
  expires_date?: string | null;
  version: string;
  keywords: string[];
  category: string;
  section?: string | null;
  content: string;
  similarity?: number;
}

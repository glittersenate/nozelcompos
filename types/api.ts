// Response types for public API

export interface PAGAExposure {
  totalExposure: number;
  lwdaShare: number;        // 75% of total
  employeeShare: number;    // 25% of total
  byViolationType: Record<string, number>;
  statute_of_limitations_years: number;
  tolling_applicable: boolean;
  estimated_class_size: number;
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
  payrollSystem: "gusto" | "adp" | "quickbooks" | "workday" | "paychex" | "generic";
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

export interface CALawChunk {
  id: string;
  source: string;           // e.g. 'CA Labor Code §510'
  title: string;            // e.g. 'Overtime Compensation'
  jurisdiction: string;     // e.g. 'California'
  state: string;            // e.g. 'CA'
  city?: string;            // e.g. 'San Francisco' (nullable)
  effective_date: string;   // ISO date when this version became law
  expires_date?: string;    // ISO date when this version expires (nullable)
  version: string;          // e.g. '2024.1'
  keywords: string[];       // e.g. ['overtime', 'daily', 'weekly']
  category: string;         // e.g. 'overtime'
  wage_order?: number;      // IWC Wage Order number if applicable
  section?: string;         // e.g. '510'
  content: string;          // The actual statute text
  similarity?: number;      // Cosine similarity score from retrieval
}


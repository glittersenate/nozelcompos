/**
 * POST /api/corrections/generate
 *
 * Generates a payroll correction CSV for a completed compliance analysis.
 * Supports both single-check (analysisId) and batch (batchId) requests.
 * Authenticates via Clerk, rate-limits, fetches violations from the database,
 * transforms them into canonical corrections, and returns a system-specific
 * CSV file with download headers.
 */

import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import JSZip from "jszip";
import {
  getUser,
  getComplianceCheck,
  getViolationsByCheck,
  getBatchUpload,
  getComplianceChecksByBatch,
  getViolationsByBatch,
  createCorrectionFile,
} from "@/lib/db/queries";
import { rateLimiter, getRateLimitHeaders } from "@/lib/rate-limiter";

import {
  generateCorrectionsFromViolations,
  aggregateCorrections,
  calculateTotalAdjustment,
  generateCorrectionSummary,
} from "@/lib/correction-model";
import { getAdapter, isValidPayrollSystem } from "@/lib/payroll-adapters";
import type { PayrollSystem } from "@/lib/payroll-adapters/types";
import type { ViolationResult } from "@/lib/compliance-analyzer";
import type { Violation } from "@/types/database";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Map a database Violation row to the ViolationResult interface expected by
 * the correction model.
 */
function toViolationResult(v: Violation): ViolationResult {
  return {
    employee_name: v.employee_name,
    violation_type: v.violation_type,
    severity: v.severity,
    description: v.description,
    law_citation: v.law_citation,
    penalty_estimate: v.penalty_estimate,
    current_value: v.current_value,
    required_value: v.required_value,
    suggested_fix: v.suggested_fix,
    combo_violations: v.combo_violations ?? [],
    industry_context: v.industry_context,
    detected_loopholes: [],
  };
}

/**
 * Build a CSV header comment block with metadata for traceability.
 */
function buildCsvHeader(
  id: string,
  payrollSystem: string,
  totalCorrections: number,
  batchMeta?: { totalFiles: number },
): string {
  const lines = [
    "# Nozel Payroll Corrections - Review before upload",
    `# Generated: ${new Date().toISOString()}`,
    batchMeta
      ? `# Batch ID: ${id} (${batchMeta.totalFiles} files)`
      : `# Analysis ID: ${id}`,
    `# Payroll System: ${payrollSystem}`,
    `# Total Corrections: ${totalCorrections}`,
    "",
  ];
  return lines.join("\n");
}

// ─── Route Handler ────────────────────────────────────────────────────────────

export async function POST(req: Request) {
  // Rate-limit headers to attach to every response
  let rlHeaders: Record<string, string> = {};

  try {
    // 1. Authenticate user via Clerk
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Parse and validate request body
    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid or missing JSON in request body" },
        { status: 400 },
      );
    }

    const { analysisId, batchId, payrollSystem, preview, mode } = body as {
      analysisId?: string;
      batchId?: string;
      payrollSystem?: string;
      preview?: boolean;
      mode?: "consolidated" | "separate";
    };

    const batchMode = mode ?? "consolidated";

    // Validate: require exactly one of analysisId or batchId
    if (analysisId && batchId) {
      return NextResponse.json(
        { error: "Provide either analysisId or batchId, not both" },
        { status: 400 },
      );
    }

    if (!analysisId && !batchId) {
      return NextResponse.json(
        { error: "Missing required field: analysisId or batchId" },
        { status: 400 },
      );
    }

    // payrollSystem is required unless this is a preview request
    if (!preview && !payrollSystem) {
      return NextResponse.json(
        {
          error:
            "Missing required field: payrollSystem is required for CSV generation",
        },
        { status: 400 },
      );
    }

    // 3. Validate payroll system parameter (skip for preview)
    let validatedSystem: PayrollSystem | null = null;
    if (payrollSystem) {
      if (!isValidPayrollSystem(payrollSystem)) {
        return NextResponse.json(
          {
            error: `Invalid payroll system: "${payrollSystem}". Supported systems: adp, gusto, paychex, quickbooks, workday, generic`,
          },
          { status: 400 },
        );
      }
      validatedSystem = payrollSystem;
    }

    // 4. Rate limiting
    const user = await getUser(userId);
    const tier = user?.subscription_status === "active" ? "pro" : "free";

    const rl = rateLimiter.checkRateLimit(userId, tier);
    rlHeaders = getRateLimitHeaders(rl.limit, rl.remaining, rl.resetAt);

    if (!rl.allowed) {
      return new NextResponse(
        JSON.stringify({ error: "Rate limit exceeded", resetAt: rl.resetAt }),
        { status: 429, headers: rlHeaders },
      );
    }

    rateLimiter.recordRequest(userId);

    // ── Branch: batch vs single ─────────────────────────────────────────

    let violations: Violation[];
    let headerLabel: string;
    let filenameSlug: string;
    let batchMeta: { totalFiles: number } | undefined;
    let checkIdsForTracking: string[];
    let batchChecks: Awaited<ReturnType<typeof getComplianceChecksByBatch>> =
      [];

    if (batchId) {
      // ── Batch path ──────────────────────────────────────────────────

      const batch = await getBatchUpload(batchId, userId);
      if (!batch) {
        return new NextResponse(
          JSON.stringify({ error: "Batch not found or access denied" }),
          { status: 404, headers: rlHeaders },
        );
      }

      if (batch.status === "processing") {
        return new NextResponse(
          JSON.stringify({
            error: "Batch is still processing. Please wait.",
          }),
          { status: 400, headers: rlHeaders },
        );
      }

      if (batch.status === "failed") {
        return new NextResponse(
          JSON.stringify({
            error: "Batch processing failed. Cannot generate corrections.",
          }),
          { status: 400, headers: rlHeaders },
        );
      }

      batchChecks = await getComplianceChecksByBatch(batchId, userId);
      if (batchChecks.length === 0) {
        return new NextResponse(
          JSON.stringify({ error: "No checks found in this batch" }),
          { status: 400, headers: rlHeaders },
        );
      }

      violations = await getViolationsByBatch(batchId, userId);
      headerLabel = batchId;
      filenameSlug = `batch-${batchId.slice(0, 8)}`;
      batchMeta = { totalFiles: batchChecks.length };
      checkIdsForTracking = batchChecks.map((c) => c.id);
    } else {
      // ── Single-check path ───────────────────────────────────────────

      const check = await getComplianceCheck(analysisId!, userId);
      if (!check) {
        return new NextResponse(
          JSON.stringify({ error: "Analysis not found or access denied" }),
          { status: 404, headers: rlHeaders },
        );
      }

      if (check.compliance_score === null) {
        return new NextResponse(
          JSON.stringify({ error: "Analysis not yet completed" }),
          { status: 400, headers: rlHeaders },
        );
      }

      violations = await getViolationsByCheck(analysisId!);
      headerLabel = analysisId!;
      filenameSlug = validatedSystem ?? "generic";
      batchMeta = undefined;
      checkIdsForTracking = [analysisId!];
    }

    // ── Common correction generation ────────────────────────────────────

    if (violations.length === 0) {
      if (preview) {
        const summary = generateCorrectionSummary([]);
        return NextResponse.json(
          { success: true, summary },
          { status: 200, headers: rlHeaders },
        );
      }

      const adapter = getAdapter(validatedSystem!);
      const emptyCsv = adapter.transformCorrections([]);
      const header = buildCsvHeader(
        headerLabel,
        validatedSystem!,
        0,
        batchMeta,
      );

      return new NextResponse(header + emptyCsv, {
        status: 200,
        headers: {
          ...rlHeaders,
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="nozel-corrections-${filenameSlug}-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      });
    }

    // 7. Transform DB violations → ViolationResult[]
    const violationResults: ViolationResult[] =
      violations.map(toViolationResult);

    // 8. Generate canonical corrections and aggregate
    const rawCorrections = generateCorrectionsFromViolations(violationResults);
    const corrections = aggregateCorrections(rawCorrections);

    // 9a. If preview mode, return summary as JSON
    if (preview) {
      const summary = generateCorrectionSummary(corrections);
      return NextResponse.json(
        { success: true, summary },
        { status: 200, headers: rlHeaders },
      );
    }

    // 9b. Transform corrections to system-specific CSV
    if (!validatedSystem) {
      return NextResponse.json(
        { error: "payrollSystem is required for CSV generation" },
        { status: 400, headers: rlHeaders },
      );
    }
    const adapter = getAdapter(validatedSystem);
    const csvBody = adapter.transformCorrections(corrections);
    
    // Omit comment blocks entirely for all specific payroll systems to prevent import parser syntax failures.
    // Only prepend headers for the 'generic' download format.
    let csv = csvBody;
    if (validatedSystem === "generic") {
      const header = buildCsvHeader(
        headerLabel,
        validatedSystem,
        corrections.length,
        batchMeta,
      );
      csv = header + csvBody;
    }

    // 10. Track correction file generation (non-blocking) — single record
    const totalAmount = calculateTotalAdjustment(corrections);
    const now = new Date().toISOString();

    createCorrectionFile({
      check_id: checkIdsForTracking[0],
      payroll_system: validatedSystem!,
      total_corrections: corrections.length,
      total_adjustment_amount: totalAmount,
      downloaded_at: now,
    }).catch((err) => {
      console.error("Failed to track correction file:", err);
    });

    // ── Separate-per-file mode (batch only) ─────────────────────────────
    if (batchId && batchMode === "separate") {
      const zip = new JSZip();
      const dateSlug = new Date().toISOString().slice(0, 10);

      for (const check of batchChecks) {
        const checkViolations = violations.filter(
          (v) => v.check_id === check.id,
        );
        if (checkViolations.length === 0) continue;

        const checkResults = checkViolations.map(toViolationResult);
        const checkRaw = generateCorrectionsFromViolations(checkResults);
        const checkCorrected = aggregateCorrections(checkRaw);
        const checkCsvBody = adapter.transformCorrections(checkCorrected);
        let finalCheckCsv = checkCsvBody;
        if (validatedSystem === "generic") {
          const checkHeader = buildCsvHeader(
            check.id,
            validatedSystem!,
            checkCorrected.length,
          );
          finalCheckCsv = checkHeader + checkCsvBody;
        }

        const safeName = check.file_name
          .replace(/\.[^.]+$/, "")
          .replace(/[^a-zA-Z0-9_-]/g, "_");
        zip.file(
          `nozel-corrections-${safeName}-${validatedSystem}-${dateSlug}.csv`,
          finalCheckCsv,
        );
      }

      const zipData = await zip.generateAsync({ type: "uint8array" });
      const zipFilename = `nozel-corrections-batch-${validatedSystem}-${new Date().toISOString().slice(0, 10)}.zip`;

      return new NextResponse(Buffer.from(zipData), {
        status: 200,
        headers: {
          ...rlHeaders,
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="${zipFilename}"`,
          "X-Corrections-Count": String(corrections.length),
          "X-Total-Amount": String(totalAmount),
        },
      });
    }

    // ── Consolidated mode (default) ─────────────────────────────────────
    const filename = `nozel-corrections-${batchId ? filenameSlug + "-" + validatedSystem : filenameSlug}-${new Date().toISOString().slice(0, 10)}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        ...rlHeaders,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Corrections-Count": String(corrections.length),
        "X-Total-Amount": String(totalAmount),
      },
    });
  } catch (error) {
    console.error("Correction generation error:", error);

    return new NextResponse(
      JSON.stringify({ error: "Failed to generate correction file" }),
      {
        status: 500,
        headers: {
          ...rlHeaders,
          "Content-Type": "application/json",
        },
      },
    );
  }
}

import { NextResponse } from "next/server";
import { validateApiKey } from "@/lib/auth-utils";
import { getComplianceCheck } from "@/lib/db/queries";

// Phase descriptions
const phaseDescriptions: Record<string, string> = {
  initializing: "Initializing analysis",
  cache_lookup: "Checking cache and patterns",
  rules_analysis: "Checking cache and rules",
  ai_processing: "Running AI validation",
  finalizing: "Finalizing results",
  completed: "Completed",
};

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const authHeader = _req.headers.get("authorization");
    const validation = await validateApiKey(authHeader);
    if (!validation.valid || !validation.apiKey) {
      return NextResponse.json(
        { error: validation.error || "Invalid API key" },
        { status: 401 },
      );
    }

    const apiKey = validation.apiKey;
    const batchId = params.id;
    const check = await getComplianceCheck(batchId, apiKey.user_id);
    if (!check) {
      return NextResponse.json({ error: "Batch not found" }, { status: 404 });
    }

    const status =
      check.processing_time_seconds === null ? "processing" : "completed";

    // Calculate estimated time remaining
    let estimatedTimeRemaining: number | null = null;
    if (
      status === "processing" &&
      check.progress_percentage &&
      check.progress_percentage > 10 &&
      check.processing_time_seconds === null
    ) {
      // Estimate based on current progress rate
      const elapsedSeconds =
        (Date.now() - new Date(check.created_at).getTime()) / 1000;
      const estimatedTotal = (elapsedSeconds / check.progress_percentage) * 100;
      estimatedTimeRemaining = Math.max(
        0,
        Math.ceil(estimatedTotal - elapsedSeconds),
      );
    }

    const response = {
      batch_id: check.id,
      status,
      progress_percentage: check.progress_percentage || 0,
      current_phase: check.current_phase || "initializing",
      phase_description:
        phaseDescriptions[check.current_phase || "initializing"] ||
        "Processing",
      employees_processed: check.current_employee_index || 0,
      total_employees: check.total_employees,
      estimated_time_remaining_seconds: estimatedTimeRemaining,
      phase_details: check.phase_details || {},
      ...(status === "completed" && {
        violations_found: check.violations_found,
        compliance_score: check.compliance_score,
        risk_score: check.risk_score,
        processing_time_seconds: check.processing_time_seconds,
      }),
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("/api/v1/batch/[id]/status error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}

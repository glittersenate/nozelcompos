import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getComplianceCheck } from "@/lib/db/queries";

// Phase descriptions for the dashboard's batch progress polling.
const phaseDescriptions: Record<string, string> = {
  initializing: "Initializing analysis",
  cache_lookup: "Checking cache and patterns",
  rules_analysis: "Checking cache and rules",
  ai_processing: "Running AI validation",
  finalizing: "Finalizing results",
  completed: "Completed",
};

/**
 * Session-authenticated batch progress endpoint for the dashboard's
 * BatchProgressIndicator polling loop. Called from the batch results
 * page while a batch upload is processing.
 */
export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const check = await getComplianceCheck(params.id, userId);
    if (!check) {
      return NextResponse.json({ error: "Check not found" }, { status: 404 });
    }

    const status =
      check.processing_time_seconds === null ? "processing" : "completed";

    // Estimate remaining time from current progress rate.
    let estimatedTimeRemaining: number | null = null;
    if (
      status === "processing" &&
      check.progress_percentage &&
      check.progress_percentage > 10 &&
      check.processing_time_seconds === null
    ) {
      const elapsedSeconds =
        (Date.now() - new Date(check.created_at).getTime()) / 1000;
      const estimatedTotal = (elapsedSeconds / check.progress_percentage) * 100;
      estimatedTimeRemaining = Math.max(
        0,
        Math.ceil(estimatedTotal - elapsedSeconds),
      );
    }

    return NextResponse.json({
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
        processing_time_seconds: check.processing_time_seconds,
      }),
    });
  } catch (error) {
    console.error("/api/batch/[id]/progress error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
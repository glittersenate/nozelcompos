import { NextResponse } from "next/server";
import { validateApiKey } from "@/lib/auth-utils";
import { getComplianceCheck } from "@/lib/db/queries";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const authHeader = _req.headers.get("authorization");
    const validation = await validateApiKey(authHeader);
    if (!validation.valid || !validation.apiKey) {
      return NextResponse.json(
        { error: validation.error || "Invalid API key" },
        { status: 401 }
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

    return NextResponse.json({
      batch_id: check.id,
      status,
      total_employees: check.total_employees,
      violations_found: check.violations_found,
      compliance_score: check.compliance_score,
      processing_time_seconds: check.processing_time_seconds,
    });
  } catch (error) {
    console.error("/api/v1/batch/[id]/status error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

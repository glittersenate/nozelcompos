import { auth } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { getComplianceCheck } from "@/lib/db/queries";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const syncId = searchParams.get("syncId");

    if (!syncId) {
      return NextResponse.json({ error: "Missing syncId parameter" }, { status: 400 });
    }

    const check = await getComplianceCheck(syncId, userId);

    if (!check) {
      return NextResponse.json({ error: "Sync record not found" }, { status: 404 });
    }

    // Determine status from progress percentage and checking phases
    const progress = check.progress_percentage || 0;
    const isCompleted = progress === 100;
    const isFailed = check.current_phase === "failed";

    if (isFailed) {
      return NextResponse.json({
        status: "failed",
        progress,
        message: "Compliance checking failed.",
      });
    }

    if (isCompleted) {
      return NextResponse.json({
        status: "completed",
        progress: 100,
        violationsCount: check.violations_found,
        complianceScore: check.compliance_score,
        riskScore: check.risk_score,
        message: "Sync completed.",
      });
    }

    return NextResponse.json({
      status: "pending",
      progress,
      message: check.current_phase || "Analyzing payroll compliance...",
    });
  } catch (error: any) {
    console.error("Sync status check error:", error);
    return NextResponse.json({ error: error?.message || "Internal server error" }, { status: 500 });
  }
}

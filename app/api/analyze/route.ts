import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import {
  getComplianceCheck,
  getUser,
  incrementTrialChecks,
} from "@/lib/db/queries";
import { analyzePayrollCompliance } from "@/lib/compliance-analyzer";

export async function POST(req: Request) {
  try {
    // Authenticate user
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Parse request body
    const body = await req.json();
    const { checkId } = body;

    if (!checkId) {
      return NextResponse.json(
        { error: "Missing checkId in request body" },
        { status: 400 },
      );
    }

    // Fetch compliance check and verify ownership
    const check = await getComplianceCheck(checkId, userId);

    if (!check) {
      return NextResponse.json(
        { error: "Compliance check not found or access denied" },
        { status: 404 },
      );
    }

    // Check if already analyzed
    if (
      check.compliance_score !== null &&
      check.compliance_score !== undefined
    ) {
      return NextResponse.json({
        success: true,
        checkId: check.id,
        totalEmployees: check.total_employees,
        violationsFound: check.violations_found,
        complianceScore: check.compliance_score,
        processingTimeSeconds: check.processing_time_seconds || 0,
        message: "Analysis already completed",
      });
    }

    // Increment trial checks before analysis for trial users
    const user = await getUser(userId);
    if (user && user.subscription_status === "trial") {
      await incrementTrialChecks(userId);
    }

    // Perform analysis
    const result = await analyzePayrollCompliance(checkId, userId);

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Analysis error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred during analysis",
      },
      { status: 500 },
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import {
  getUser,
  getTempUpload,
  deleteTempUpload,
  createComplianceCheck,
  incrementTrialChecks,
} from "@/lib/db/queries";
import { analyzePayrollCompliance } from "@/lib/compliance-analyzer";
import { getTrialStatus } from "@/lib/auth-utils";
import type { EmployeeRecord } from "@/lib/csv-parser";

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await getUser(userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const body = await req.json();
    const { previewId, correctedData } = body;

    if (!previewId) {
      return NextResponse.json({ error: "Missing previewId" }, { status: 400 });
    }

    if (!correctedData || !Array.isArray(correctedData)) {
      return NextResponse.json(
        { error: "Invalid correctedData" },
        { status: 400 }
      );
    }

    // Fetch temp upload
    const tempUpload = await getTempUpload(previewId, userId);
    if (!tempUpload) {
      return NextResponse.json(
        { error: "Preview not found or expired" },
        { status: 404 }
      );
    }

    // Create compliance check with corrected data
    const check = await createComplianceCheck({
      user_id: userId,
      file_name: tempUpload.file_name,
      total_employees: correctedData.length,
      violations_found: 0,
      compliance_score: null,
      processing_time_seconds: null,
      raw_data: correctedData,
      violations: null,
      batch_id: null,
    });

    // Increment trial checks if user is on trial
    const trialStatus = await getTrialStatus(user);
    if (user.subscription_status === "trial" && trialStatus.canPerformCheck) {
      await incrementTrialChecks(userId);
    }

    // Run compliance analysis on corrected data
    await analyzePayrollCompliance(check.id, userId);

    // Delete temp upload after successful analysis
    await deleteTempUpload(previewId, userId);

    return NextResponse.json({
      success: true,
      checkId: check.id,
      totalEmployees: correctedData.length,
    });
  } catch (error) {
    console.error("Confirm upload error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Upload confirmation failed",
      },
      { status: 500 }
    );
  }
}

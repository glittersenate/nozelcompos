import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import {
  getUser,
  createComplianceCheck,
  incrementTrialChecks,
} from "@/lib/db/queries";
import { getTrialStatus } from "@/lib/auth-utils";
import { parseCSVFromString } from "@/lib/csv-parser";
import { analyzePayrollCompliance } from "@/lib/compliance-analyzer";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export async function POST(req: Request) {
  try {
    // Authentication check
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get user from database
    const user = await getUser(userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Trial validation with enforcement
    const trialStatus = await getTrialStatus(user);
    if (!trialStatus.canPerformCheck) {
      return NextResponse.json(
        { error: "Trial expired. Please upgrade to continue." },
        { status: 403 }
      );
    }

    // Parse FormData
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File size exceeds 10MB limit" },
        { status: 400 }
      );
    }

    // Validate file type
    if (!file.name.toLowerCase().endsWith(".csv")) {
      return NextResponse.json(
        { error: "Only CSV files are accepted" },
        { status: 400 }
      );
    }

    // Read file content as text
    const fileContent = await file.text();

    // Parse CSV from string
    const result = parseCSVFromString(fileContent);

    if (!result.success) {
      return NextResponse.json(
        { error: result.errors.join(". ") },
        { status: 400 }
      );
    }

    const employeeRecords = result.data;

    if (employeeRecords.length === 0) {
      return NextResponse.json(
        { error: "CSV file contains no valid employee records" },
        { status: 400 }
      );
    }

    // Create compliance check record
    const check = await createComplianceCheck({
      user_id: userId,
      file_name: file.name,
      total_employees: employeeRecords.length,
      violations_found: 0,
      compliance_score: null,
      processing_time_seconds: null,
      raw_data: employeeRecords,
      violations: null,
      batch_id: null,
    });

    // Increment trial checks if user is on trial
    if (user.subscription_status === "trial") {
      await incrementTrialChecks(userId);
    }

    // Trigger analysis in the background (don't wait for it)
    analyzePayrollCompliance(check.id, userId).catch((error) => {
      console.error("Background analysis error:", error);
      // Error is logged but doesn't block the response
    });

    // Return immediately with 202 Accepted
    return NextResponse.json(
      {
        success: true,
        checkId: check.id,
        totalEmployees: check.total_employees,
      },
      { status: 202 } // 202 = Accepted, processing in background
    );
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred during upload",
      },
      { status: 500 }
    );
  }
}

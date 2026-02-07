import { auth, clerkClient } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import {
  getUser,
  createUser,
  createComplianceCheck,
  incrementTrialChecks,
  createTempUpload,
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

    // Get user from database (create on-demand if missing)
    let user = await getUser(userId);
    if (!user) {
      try {
        const clerk = await clerkClient();
        const clerkUser = await clerk.users.getUser(userId);
        const email = clerkUser.emailAddresses[0]?.emailAddress || "";
        const name =
          clerkUser.fullName ||
          [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
          clerkUser.username ||
          null;

        user = await createUser({
          id: userId,
          email,
          name,
          trial_started_at: new Date().toISOString(),
          trial_checks_used: 0,
          subscription_status: "trial",
          dodo_payment_id: null,
          email_notifications_enabled: true,
        });

        console.log("✓ User created on-demand:", userId, user.email);

        // Verify user was actually created by re-fetching
        const verifyUser = await getUser(userId);
        if (!verifyUser) {
          throw new Error("User creation succeeded but verification failed");
        }
      } catch (createError) {
        console.error("Failed to create user on-demand:", createError);
        return NextResponse.json(
          { error: "Failed to initialize user account. Please try again." },
          { status: 500 },
        );
      }
    }

    // Double-check user exists before proceeding
    if (!user) {
      console.error("User still null after creation attempt:", userId);
      return NextResponse.json(
        { error: "User account initialization failed" },
        { status: 500 },
      );
    }

    // Trial validation with enforcement
    const trialStatus = await getTrialStatus(user);
    if (!trialStatus.canPerformCheck) {
      return NextResponse.json(
        { error: "Trial expired. Please upgrade to continue." },
        { status: 403 },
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
        { status: 400 },
      );
    }

    // Validate file type
    if (!file.name.toLowerCase().endsWith(".csv")) {
      return NextResponse.json(
        { error: "Only CSV files are accepted" },
        { status: 400 },
      );
    }

    // Read file content as text
    const fileContent = await file.text();

    // Parse CSV from string with strict validation for server-side
    const result = parseCSVFromString(fileContent, true);

    // Check for recovery paths: suggestions or data issues
    const hasSuggestions =
      Object.keys(result.suggestedMappings ?? {}).length > 0;
    const hasDataIssues =
      (result.dataIssues?.negativePayRows?.length ?? 0) > 0 ||
      (result.dataIssues?.missingNameRows?.length ?? 0) > 0 ||
      (result.dataIssues?.invalidHoursRows?.length ?? 0) > 0 ||
      (result.dataIssues?.anomalies?.length ?? 0) > 0;

    // If parse failed, check if we can recover with temp upload
    if (!result.success && (hasSuggestions || hasDataIssues)) {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour from now

      const tempUpload = await createTempUpload({
        user_id: userId,
        file_name: file.name,
        raw_csv_content: fileContent,
        parsed_data: result.data,
        data_issues: result.dataIssues || {
          negativePayRows: [],
          missingNameRows: [],
          invalidHoursRows: [],
          partialRows: [],
          anomalies: [],
        },
        suggested_mappings: result.suggestedMappings || {},
        warnings: result.warnings || [],
        status: "pending",
        expires_at: expiresAt.toISOString(),
      });

      return NextResponse.json(
        {
          success: false,
          requiresCorrection: true,
          previewId: tempUpload.id,
          message: result.errors.join(". "),
          parsedData: result.data,
          dataIssues: result.dataIssues,
          suggestedMappings: result.suggestedMappings,
        },
        { status: 200 },
      );
    }

    // Hard error if parse failed with no recovery path
    if (!result.success) {
      return NextResponse.json(
        { error: result.errors.join(". ") },
        { status: 400 },
      );
    }

    const employeeRecords = result.data;

    if (employeeRecords.length === 0) {
      return NextResponse.json(
        { error: "CSV file contains no valid employee records" },
        { status: 400 },
      );
    }

    // If parse succeeded but has data issues, create temp upload for correction
    if (hasDataIssues) {
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour from now

      const tempUpload = await createTempUpload({
        user_id: userId,
        file_name: file.name,
        raw_csv_content: fileContent,
        parsed_data: employeeRecords,
        data_issues: result.dataIssues || {
          negativePayRows: [],
          missingNameRows: [],
          invalidHoursRows: [],
          partialRows: [],
          anomalies: [],
        },
        suggested_mappings: result.suggestedMappings || {},
        warnings: result.warnings || [],
        status: "pending",
        expires_at: expiresAt.toISOString(),
      });

      return NextResponse.json(
        {
          success: false,
          requiresCorrection: true,
          previewId: tempUpload.id,
          message:
            "CSV has data quality issues. Please review and fix them before proceeding.",
          parsedData: employeeRecords,
          dataIssues: result.dataIssues,
          suggestedMappings: result.suggestedMappings,
        },
        { status: 200 },
      );
    }
    const check = await createComplianceCheck({
      user_id: userId,
      file_name: file.name,
      total_employees: employeeRecords.length,
      violations_found: 0,
      raw_data: employeeRecords,
      violations: null,
      batch_id: null,
    });

    // Increment trial checks if user is on trial
    if (user.subscription_status === "trial") {
      await incrementTrialChecks(userId);
    }

    // Analyze the compliance check synchronously
    await analyzePayrollCompliance(check.id, userId);

    // Return success with the check ID
    return NextResponse.json(
      {
        success: true,
        checkId: check.id,
        totalEmployees: check.total_employees,
      },
      { status: 200 },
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
      { status: 500 },
    );
  }
}

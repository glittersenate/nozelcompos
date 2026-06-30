import { auth, clerkClient } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { rateLimiter, getRateLimitHeaders } from "@/lib/rate-limiter";
import {
  getUser,
  createBatchUpload,
  createComplianceCheck,
  incrementTrialChecks,
  updateBatchUpload,
  createTempUpload,
} from "@/lib/db/queries";
import { getTrialStatus } from "@/lib/auth-utils";
import { parseCSVFromString } from "@/lib/csv-parser";
import { analyzePayrollCompliance } from "@/lib/compliance-analyzer";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_BATCH_FILES = 10;

export async function POST(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limiting
    const userProfile = await getUser(userId);
    const tier = userProfile?.subscription_status === "active" ? "pro" : "free";
    const rateCheck = rateLimiter.checkRateLimit(userId, tier);
    const rateHeaders = getRateLimitHeaders(
      rateCheck.limit,
      rateCheck.remaining,
      rateCheck.resetAt
    );

    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded" },
        { status: 429, headers: rateHeaders }
      );
    }
    rateLimiter.recordRequest(userId);

    let user = await getUser(userId);
    if (!user) {
      return NextResponse.json(
        { error: "Account not found. Contact support to get access." },
        { status: 403 },
      );
    }

    const trialStatus = await getTrialStatus(user);
    if (!trialStatus.canPerformCheck) {
      return NextResponse.json(
        { error: "Trial ended. Book a demo to continue." },
        { status: 403 },
      );
    }

    const formData = await req.formData();
    const files = formData.getAll("files") as File[];

    if (files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    if (files.length > MAX_BATCH_FILES) {
      return NextResponse.json(
        { error: `Maximum ${MAX_BATCH_FILES} files allowed per batch` },
        { status: 400 },
      );
    }

    // Validate all files first
    for (const file of files) {
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `File ${file.name} exceeds 10MB limit` },
          { status: 400 },
        );
      }
      if (!file.name.toLowerCase().endsWith(".csv")) {
        return NextResponse.json(
          { error: `File ${file.name} is not a CSV file` },
          { status: 400 },
        );
      }
    }

    // Create batch upload record
    const batch = await createBatchUpload({
      user_id: userId,
      total_files: files.length,
      completed_files: 0,
      failed_files: 0,
      status: "processing",
    });

    const processingPromises = files.map(async (file) => {
      try {
        const fileContent = await file.text();
        const result = parseCSVFromString(fileContent, true);

        // Check for data issues or suggestions
        const hasSuggestions =
          Object.keys(result.suggestedMappings ?? {}).length > 0;
        const hasDataIssues =
          (result.dataIssues?.negativePayRows?.length ?? 0) > 0 ||
          (result.dataIssues?.missingNameRows?.length ?? 0) > 0 ||
          (result.dataIssues?.invalidHoursRows?.length ?? 0) > 0 ||
          (result.dataIssues?.anomalies?.length ?? 0) > 0 ||
          (result.dataIssues?.missingHourlyRateRows?.length ?? 0) > 0 ||
          (result.dataIssues?.suggestedCalculations?.length ?? 0) > 0;

        // If parse failed or has issues, create temp upload instead of analyzing
        if (!result.success || hasSuggestions || hasDataIssues) {
          const now = new Date();
          const expiresAt = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour from now

          // Reparse in non-strict mode to get the parsed data baseline for editing
          const nonStrictResult = parseCSVFromString(fileContent, false);
          const parsedDataToStore = nonStrictResult.data && nonStrictResult.data.length > 0
            ? nonStrictResult.data
            : result.data;

           const tempUpload = await createTempUpload({
            user_id: userId,
            file_name: file.name,
            raw_csv_content: fileContent,
            parsed_data: parsedDataToStore,
            data_issues: result.dataIssues || {
              negativePayRows: [],
              missingNameRows: [],
              invalidHoursRows: [],
              partialRows: [],
              anomalies: [],
              suggestedCalculations: [],
            },
            suggested_mappings: result.suggestedMappings || {},
            warnings: result.warnings || [],
            status: "pending",
            expires_at: expiresAt.toISOString(),
          });

          return {
            fileName: file.name,
            success: false,
            requiresCorrection: true,
            previewId: tempUpload.id,
            message: !result.success
              ? result.errors.join(". ")
              : "Data quality issues detected",
            dataIssues: result.dataIssues,
            suggestedCalculations: result.dataIssues?.suggestedCalculations,
            suggestedMappings: result.suggestedMappings,
          };
        }

        const employeeRecords = result.data;
        if (employeeRecords.length === 0) {
          throw new Error("No valid employee records");
        }

        // Create compliance check with batch_id
        const check = await createComplianceCheck({
          user_id: userId,
          file_name: file.name,
          total_employees: employeeRecords.length,
          violations_found: 0,
          raw_data: employeeRecords,
          violations: null,
          batch_id: batch.id,
        });

        // Trigger analysis
        await analyzePayrollCompliance(check.id, userId);

        return {
          success: true,
          checkId: check.id,
          fileName: file.name,
          status_url: `/api/batch/${check.id}/status`,
          poll_interval_seconds: 2,
        };
      } catch (error) {
        console.error(`Error processing ${file.name}:`, error);
        return {
          success: false,
          fileName: file.name,
          error: error instanceof Error ? error.message : "Unknown error",
        };
      }
    });

    const results = await Promise.all(processingPromises);
    const successCount = results.filter((r) => r.success).length;
    const failedCount = results.filter((r) => !r.success).length;

    // Update batch status
    await updateBatchUpload(batch.id, {
      completed_files: successCount,
      failed_files: failedCount,
      status: failedCount === files.length ? "failed" : "completed",
    });

    // Increment trial checks for successful uploads
    if (user.subscription_status === "trial" && successCount > 0) {
      for (let i = 0; i < successCount; i++) {
        await incrementTrialChecks(userId);
      }
    }

    return NextResponse.json({
      success: true,
      batchId: batch.id,
      totalFiles: files.length,
      successCount,
      failedCount,
      poll_interval_seconds: 2,
      results,
    });
  } catch (error) {
    console.error("Batch upload error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Batch upload failed" },
      { status: 500 },
    );
  }
}

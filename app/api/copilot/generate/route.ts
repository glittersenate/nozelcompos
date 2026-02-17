/**
 * Copilot Generate API Endpoint
 *
 * POST /api/copilot/generate
 *
 * Generates downloadable CSV and/or email notification files based on a preview action.
 * Returns base64-encoded files ready for download.
 */

import { auth } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import {
  getUser,
  getCopilotAction,
  updateCopilotAction,
  getComplianceCheck,
} from "@/lib/db/queries";
import { queryViolations } from "@/lib/copilot/violation-query";
import { createCorrectionWorkflow } from "@/lib/copilot/correction-workflow";
import { generateEmailZip } from "@/lib/copilot/email-templates";
import { rateLimiter, getRateLimitHeaders } from "@/lib/rate-limiter";
import { isValidPayrollSystem } from "@/lib/payroll-adapters/index";
import { trackFileGenerated, trackError } from "@/lib/analytics";
import { recordResponseTime } from "@/lib/monitoring/copilot-metrics";
import { isCopilotEnabledForUser } from "@/lib/feature-flags";

export const runtime = "nodejs";

const GENERATE_TIMEOUT_MS = 60_000;

/**
 * Format date for filename
 */
function getDateString(): string {
  return new Date().toISOString().split("T")[0];
}

export async function POST(req: NextRequest) {
  try {
    const timeoutPromise = new Promise<NextResponse>((_, reject) =>
      setTimeout(
        () => reject(new Error("Generate request timeout")),
        GENERATE_TIMEOUT_MS,
      ),
    );

    const handlerPromise = (async () => {
      const requestStart = Date.now();
      // Authentication
      const { userId } = await auth();

      if (!userId) {
        return NextResponse.json(
          { success: false, error: "Unauthorized" },
          { status: 401 },
        );
      }

      // Feature flag check
      const copilotEnabled = await isCopilotEnabledForUser(userId);
      if (!copilotEnabled) {
        return NextResponse.json(
          {
            success: false,
            error: "Copilot is not available for your account",
          },
          { status: 403 },
        );
      }

      // Parse request body
      const body = await req.json().catch(() => ({}));
      const { actionId, outputType, payrollSystem } = body;

      // Validation
      if (!actionId) {
        return NextResponse.json(
          { success: false, error: "actionId is required" },
          { status: 400 },
        );
      }

      const normalizedOutputType = outputType || "csv_only";
      if (!["csv_only", "both"].includes(normalizedOutputType)) {
        return NextResponse.json(
          { success: false, error: "Invalid outputType" },
          { status: 400 },
        );
      }

      if (!payrollSystem) {
        return NextResponse.json(
          { success: false, error: "payrollSystem is required" },
          { status: 400 },
        );
      }

      if (!isValidPayrollSystem(payrollSystem)) {
        return NextResponse.json(
          { success: false, error: "Invalid payroll system" },
          { status: 400 },
        );
      }

      // Rate limiting
      const user = await getUser(userId);
      const tier = user?.subscription_status === "active" ? "pro" : "free";

      const rateCheck = rateLimiter.checkRateLimit(userId, tier);
      const rateHeaders = getRateLimitHeaders(
        rateCheck.limit,
        rateCheck.remaining,
        rateCheck.resetAt,
      );

      if (!rateCheck.allowed) {
        return NextResponse.json(
          { success: false, error: "Rate limit exceeded" },
          { status: 429, headers: rateHeaders },
        );
      }

      rateLimiter.recordRequest(userId);

      // Verify action ownership
      const action = await getCopilotAction(actionId);

      if (!action || action.user_id !== userId) {
        return NextResponse.json(
          { success: false, error: "Action not found" },
          { status: 403, headers: rateHeaders },
        );
      }

      if (!action.analysis_id) {
        return NextResponse.json(
          { success: false, error: "Action is missing analysisId" },
          { status: 400, headers: rateHeaders },
        );
      }

      const actionAnalysisId = action.analysis_id;

      // Verify analysis still exists for this user
      const complianceCheck = await getComplianceCheck(
        actionAnalysisId,
        userId,
      );

      if (!complianceCheck) {
        return NextResponse.json(
          { success: false, error: "Analysis not found" },
          { status: 404, headers: rateHeaders },
        );
      }

      if (complianceCheck.compliance_score === null) {
        return NextResponse.json(
          { success: false, error: "Analysis not completed" },
          { status: 400, headers: rateHeaders },
        );
      }

      // Recreate workflow from stored action
      const queryResult = await queryViolations({
        analysisId: actionAnalysisId,
        state: (action.parsed_intent.state || undefined) as string | undefined,
        violationType: (action.parsed_intent.violationType || undefined) as
          | string
          | undefined,
      });

      if (queryResult.violations.length === 0) {
        return NextResponse.json(
          { success: false, error: "No violations found for this action" },
          { status: 400, headers: rateHeaders },
        );
      }

      const workflow = await createCorrectionWorkflow(
        {
          analysisId: actionAnalysisId,
          violations: queryResult.violations,
          state: action.parsed_intent.state || undefined,
          violationType: action.parsed_intent.violationType || undefined,
        },
        userId,
        {
          existingActionId: action.id,
          persistAction: false,
        },
      );

      // Generate CSV
      const csv = await workflow.generateCSV(payrollSystem);
      const csvBase64 = Buffer.from(csv).toString("base64");
      const filenameState = action.parsed_intent.state || "all";
      const filenameViolation =
        action.parsed_intent.violationType || "violations";
      const csvFilename = `nozel-corrections-${filenameState}-${filenameViolation}-${getDateString()}.csv`;

      // Prepare response
      const downloads: Record<string, any> = {
        csv: {
          content: csvBase64,
          filename: csvFilename,
          mimeType: "text/csv",
        },
      };

      // Generate emails if requested
      if (normalizedOutputType === "both") {
        const templates = await workflow.generateEmails();
        const zipBuffer = await generateEmailZip(templates);
        const zipBase64 = zipBuffer.toString("base64");
        const zipFilename = `employee-notifications-${getDateString()}.zip`;

        downloads.emails = {
          content: zipBase64,
          filename: zipFilename,
          mimeType: "application/zip",
        };
      }

      // Update action record
      await updateCopilotAction(actionId, {
        action_taken: normalizedOutputType,
      });

      await trackFileGenerated(
        userId,
        actionId,
        normalizedOutputType,
        {
          csvBytes: Buffer.byteLength(csv),
          emailBytes:
            normalizedOutputType === "both" && downloads.emails
              ? Buffer.byteLength(downloads.emails.content, "base64")
              : 0,
          payrollSystem,
        },
        actionAnalysisId,
      );

      // Return response
      const response = NextResponse.json(
        {
          success: true,
          downloads,
        },
        { status: 200, headers: rateHeaders },
      );
      recordResponseTime("copilot_generate", Date.now() - requestStart);
      return response;
    })();

    return await Promise.race([handlerPromise, timeoutPromise]);
  } catch (error) {
    console.error("Generate endpoint error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";

    if (errorMessage === "Generate request timeout") {
      return NextResponse.json(
        { success: false, error: "Request timed out" },
        { status: 504 },
      );
    }

    await trackError("system", error, { location: "copilot_generate" });

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 },
    );
  }
}

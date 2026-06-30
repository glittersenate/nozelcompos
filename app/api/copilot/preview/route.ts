/**
 * Copilot Preview API Endpoint
 *
 * POST /api/copilot/preview
 *
 * Returns correction statistics and preview data without generating downloadable files.
 * Creates a copilot action record for tracking.
 */

import { auth } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { getUser, getComplianceCheck } from "@/lib/db/queries";
import { queryViolations } from "@/lib/copilot/violation-query";
import { createCorrectionWorkflow } from "@/lib/copilot/correction-workflow";
import { rateLimiter, getRateLimitHeaders } from "@/lib/rate-limiter";
import { trackPreviewShown, trackError } from "@/lib/analytics";
import { recordResponseTime } from "@/lib/monitoring/copilot-metrics";
import { isCopilotEnabledForUser } from "@/lib/feature-flags";

export const runtime = "nodejs";

const PREVIEW_TIMEOUT_MS = 30_000;

export async function POST(req: NextRequest) {
  try {
    const timeoutPromise = new Promise<NextResponse>((_, reject) =>
      setTimeout(
        () => reject(new Error("Preview request timeout")),
        PREVIEW_TIMEOUT_MS,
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
      const { analysisId, state, violationType } = body;

      // Validation
      if (!analysisId) {
        return NextResponse.json(
          { success: false, error: "analysisId is required" },
          { status: 400 },
        );
      }

      const normalizedState = state ? state.toUpperCase() : undefined;
      const normalizedViolationType = violationType?.toLowerCase();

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

      // Verify analysis ownership
      const complianceCheck = await getComplianceCheck(analysisId, userId);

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

      // Query violations
      const queryResult = await queryViolations({
        analysisId: complianceCheck.id,
        state: normalizedState,
        violationType: normalizedViolationType,
      });

      if (queryResult.violations.length === 0) {
        return NextResponse.json(
          { success: false, error: "No violations found" },
          { status: 400, headers: rateHeaders },
        );
      }

      // Create correction workflow
      const workflow = await createCorrectionWorkflow(
        {
          analysisId,
          violations: queryResult.violations,
          state: normalizedState,
          violationType: normalizedViolationType,
        },
        userId,
      );

      // Return response
      const response = NextResponse.json(
        {
          success: true,
          preview: workflow.preview,
          actionId: workflow.actionId,
        },
        { status: 200, headers: rateHeaders },
      );

      await trackPreviewShown(
        userId,
        workflow.actionId!,
        workflow.preview,
        analysisId,
      );
      recordResponseTime("copilot_preview", Date.now() - requestStart);

      return response;
    })();

    return await Promise.race([handlerPromise, timeoutPromise]);
  } catch (error) {
    console.error("Preview endpoint error:", error);

    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";

    if (errorMessage === "Preview request timeout") {
      return NextResponse.json(
        { success: false, error: "Request timed out" },
        { status: 504 },
      );
    }

    await trackError("system", error, { location: "copilot_preview" });

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 },
    );
  }
}

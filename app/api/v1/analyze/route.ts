import { NextResponse } from "next/server";
import { validateApiKey } from "@/lib/auth-utils";
import { rateLimiter, getRateLimitHeaders } from "@/lib/rate-limiter";
import { incrementApiCallCount, getUser } from "@/lib/db/queries";
import {
  analyzeSingleEmployee,
  getStateLaborLaws,
  getStatePenaltyEstimates,
} from "@/lib/compliance-analyzer";
import { normalizeState } from "@/lib/state-rules";
import { calculateComplianceScore } from "@/lib/db/utils";
import { calculateComplianceRiskScore } from "@/lib/severity-utils";
import type { ApiAnalyzeResponse, ApiErrorResponse } from "@/types/api";
import type { ViolationSeverity } from "@/types/database";

interface EmployeeRecord {
  name: string;
  location: string; // state code or name
  industry?: string;
  hours_worked: number;
  gross_pay: number;
  hourly_rate?: number;
  salary?: number;
  classification?: string;
}

export async function POST(req: Request) {
  const start = Date.now();
  try {
    // 1) Auth
    const authHeader = req.headers.get("authorization");
    const validation = await validateApiKey(authHeader);
    if (!validation.valid || !validation.apiKey) {
      const err: ApiErrorResponse = {
        error: validation.error || "Invalid API key",
      };
      return NextResponse.json(err, { status: 401 });
    }
    const apiKey = validation.apiKey;

    // 2) Count immediately for authenticated requests
    await incrementApiCallCount(apiKey.id);
    rateLimiter.recordRequest(apiKey.id);

    // Re-check rate limit AFTER recording the request
    const rl = rateLimiter.checkRateLimit(apiKey.id, apiKey.rate_limit_tier);
    const baseHeaders = getRateLimitHeaders(rl.limit, rl.remaining, rl.resetAt);
    if (!rl.allowed) {
      const err: ApiErrorResponse = {
        error: "Rate limit exceeded",
        resetAt: rl.resetAt,
      };
      return new NextResponse(JSON.stringify(err), {
        status: 429,
        headers: baseHeaders,
      });
    }

    // 3) Input validation
    const body = await req.json();
    // Support both top-level object and { employee: ... }
    const employee = (body?.employee ?? body) as EmployeeRecord;
    if (!employee || typeof employee !== "object") {
      const err: ApiErrorResponse = {
        error: "Missing employee data in request body",
      };
      return new NextResponse(JSON.stringify(err), {
        status: 400,
        headers: baseHeaders,
      });
    }
    const requiredFields: Array<keyof EmployeeRecord> = [
      "name",
      "location",
      "hours_worked",
      "gross_pay",
    ];
    const missing = requiredFields.filter(
      (f) => employee[f] === undefined || employee[f] === null,
    );
    if (missing.length) {
      const err: ApiErrorResponse = {
        error: `Missing required fields: ${missing.join(", ")}`,
      };
      return new NextResponse(JSON.stringify(err), {
        status: 400,
        headers: baseHeaders,
      });
    }

    // 4) Subscription check
    const user = await getUser(apiKey.user_id);
    if (!user || user.subscription_status !== "active") {
      const err: ApiErrorResponse = { error: "Active subscription required" };
      return new NextResponse(JSON.stringify(err), {
        status: 403,
        headers: baseHeaders,
      });
    }

    // 5) Analysis
    const state = normalizeState(employee.location);
    const [laws, penalties] = await Promise.all([
      getStateLaborLaws(state),
      getStatePenaltyEstimates(state),
    ]);
    const analysisResult = await analyzeSingleEmployee(
      employee,
      apiKey.user_id,
      laws,
      penalties,
    );

    // 6) Response
    const analysisTimeMs = Date.now() - start;
    const headers = baseHeaders;

    const severityBreakdown = analysisResult.violations.reduce(
      (acc: Record<ViolationSeverity, number>, v: any) => {
        acc[v.severity as ViolationSeverity] =
          (acc[v.severity as ViolationSeverity] || 0) + 1;
        return acc;
      },
      { critical: 0, high: 0, medium: 0, low: 0 } as Record<
        ViolationSeverity,
        number
      >,
    );

    const riskScore = calculateComplianceRiskScore(severityBreakdown);

    const response: ApiAnalyzeResponse = {
      success: true,
      employee: { name: employee.name, location: state },
      violations: analysisResult.violations.map((v: any) => ({
        type: v.violation_type,
        severity: v.severity,
        description: v.description,
        law_citation: v.law_citation,
        penalty_estimate: v.penalty_estimate,
        suggested_fix: v.suggested_fix,
      })),
      compliance_score: calculateComplianceScore(
        1,
        analysisResult.violations.length,
      ),
      risk_score: riskScore,
      analysis_time_ms: analysisTimeMs,
    };

    return new NextResponse(JSON.stringify(response), { status: 200, headers });
  } catch (error) {
    console.error("/api/v1/analyze error:", error);
    const err: ApiErrorResponse = { error: "Internal Server Error" };
    return NextResponse.json(err, { status: 500 });
  }
}

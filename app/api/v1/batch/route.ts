import { NextResponse } from "next/server";
import { validateApiKey } from "@/lib/auth-utils";
import { rateLimiter, getRateLimitHeaders } from "@/lib/rate-limiter";
import {
  incrementApiCallCount,
  getUser,
  createComplianceCheck,
} from "@/lib/db/queries";
import { analyzePayrollCompliance } from "@/lib/compliance-analyzer";
import type { ApiBatchResponse, ApiErrorResponse } from "@/types/api";

interface EmployeeRecord {
  name: string;
  location: string;
  industry?: string;
  hours_worked: number;
  gross_pay: number;
  hourly_rate?: number;
  salary?: number;
  classification?: string;
}

export async function POST(req: Request) {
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
    // Support both top-level array and { employees: [...] }
    const employees = (
      Array.isArray(body) ? body : body?.employees
    ) as EmployeeRecord[];
    if (!Array.isArray(employees) || employees.length === 0) {
      const err: ApiErrorResponse = {
        error: "'employees' must be a non-empty array",
      };
      return new NextResponse(JSON.stringify(err), {
        status: 400,
        headers: baseHeaders,
      });
    }
    if (employees.length > 1000) {
      const err: ApiErrorResponse = {
        error: "Maximum 1000 employees per batch",
      };
      return NextResponse.json(err, { status: 400 });
    }
    const required = ["name", "location", "hours_worked", "gross_pay"] as const;
    for (const [idx, emp] of employees.entries()) {
      const missing = required.filter(
        (f) => (emp as any)[f] === undefined || (emp as any)[f] === null
      );
      if (missing.length) {
        const err: ApiErrorResponse = {
          error: `Employee ${idx}: Missing required fields: ${missing.join(
            ", "
          )}`,
        };
        return new NextResponse(JSON.stringify(err), {
          status: 400,
          headers: baseHeaders,
        });
      }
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

    // 5) Create compliance check record (raw_data = employees)
    const check = await createComplianceCheck({
      user_id: user.id,
      file_name: "API Batch Upload",
      total_employees: employees.length,
      violations_found: 0,
      compliance_score: null,
      processing_time_seconds: null,
      raw_data: employees as any,
      violations: null,
      batch_id: null,
    });

    // 6) Return 202 Accepted with status info and process in background
    const headers = baseHeaders;
    const response: ApiBatchResponse = {
      success: true,
      batch_id: check.id,
      status: "processing",
      total_employees: employees.length,
      estimated_completion_seconds: Math.min(
        300,
        Math.ceil(employees.length / 2)
      ),
      webhook_enabled: !!apiKey.webhook_url,
      status_url: `/api/v1/batch/${check.id}/status`,
      poll_interval_seconds: 2,
    };

    // Background processing
    Promise.resolve().then(async () => {
      try {
        await analyzePayrollCompliance(
          check.id,
          user.id,
          apiKey.webhook_url || undefined,
          apiKey.id,
          apiKey.key
        );
      } catch (error) {
        console.error("Background batch processing failed:", error);
        // Send failure webhook if configured
        try {
          if (apiKey.webhook_url) {
            const { sendWebhookWithRetry } = await import(
              "@/lib/webhook-sender"
            );
            const payload = {
              event: "batch.failed",
              batch_id: check.id,
              timestamp: new Date().toISOString(),
              data: {
                total_employees: employees.length,
                violations_found: 0,
                compliance_score: 0,
                processing_time_seconds: 0,
                status: "failed",
                error: (error as any)?.message || "Processing failed",
              },
            };
            await sendWebhookWithRetry(
              apiKey.webhook_url,
              payload as any,
              apiKey.key,
              apiKey.id,
              check.id
            );
          }
        } catch {}
        // In future: update status to failed on the check
      }
    });

    return new NextResponse(JSON.stringify(response), { status: 202, headers });
  } catch (error) {
    console.error("/api/v1/batch error:", error);
    const err: ApiErrorResponse = { error: "Internal Server Error" };
    return NextResponse.json(err, { status: 500 });
  }
}

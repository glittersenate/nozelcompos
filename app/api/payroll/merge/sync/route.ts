import { auth } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { rateLimiter, getRateLimitHeaders } from "@/lib/rate-limiter";
import { getUser, createComplianceCheck, updateUser, getComplianceCheck, incrementTrialChecks } from "@/lib/db/queries";
import { decrypt } from "@/lib/encryption";
import { MergeInputAdapter } from "@/lib/payroll-adapters/merge-input-adapter";
import { analyzePayrollCompliance } from "@/lib/compliance-analyzer";
import { recordMergeSuccess, recordMergeError } from "@/lib/monitoring/merge-metrics";
import { getTrialStatus } from "@/lib/auth-utils";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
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

    // 1. Get user profile and decrypt token
    const user = await getUser(userId);
    if (!user || !user.merge_account_token) {
      return NextResponse.json(
        { error: "No payroll integration connected. Please connect your payroll provider first." },
        { status: 400 }
      );
    }

    // Enforce trial/subscription entitlement checks
    const trialStatus = await getTrialStatus(user);
    if (!trialStatus.canPerformCheck) {
      return NextResponse.json(
        { error: "Trial ended. Book a demo to continue." },
        { status: 403 }
      );
    }

    let accountToken = "";
    try {
      accountToken = decrypt(user.merge_account_token);
    } catch (decryptErr) {
      console.error("Failed to decrypt merge token:", decryptErr);
      return NextResponse.json(
        { error: "Invalid integration credentials. Please reconnect your payroll provider." },
        { status: 400 }
      );
    }

    // 2. Fetch and transform payroll data
    // Use optional date parameters if passed in body
    const body = await req.json().catch(() => ({}));
    const { startDate, endDate } = body;

    const employeeRecords = await MergeInputAdapter.transformToEmployeeRecords(
      accountToken,
      startDate,
      endDate
    );

    if (!employeeRecords || employeeRecords.length === 0) {
      return NextResponse.json(
        { error: "No payroll records found for the specified period." },
        { status: 400 }
      );
    }

    // 3. Create compliance check in DB
    const check = await createComplianceCheck({
      user_id: userId,
      file_name: `Merge Sync - ${new Date().toLocaleDateString()}`,
      total_employees: employeeRecords.length,
      violations_found: 0,
      raw_data: employeeRecords,
      violations: null,
      batch_id: null,
      source: "merge",
    });

    // 4. Run compliance analysis synchronously
    await analyzePayrollCompliance(check.id, userId);

    // Increment trial checks if user is on trial
    if (user.subscription_status === "trial") {
      await incrementTrialChecks(userId);
    }

    // 5. Update last_sync_at timestamp
    const nowStr = new Date().toISOString();
    await updateUser(userId, {
      last_sync_at: nowStr,
    });

    // Fetch the updated check to return latest violation stats
    const updatedCheck = await getComplianceCheck(check.id, userId);

    recordMergeSuccess(userId);

    return NextResponse.json({
      success: true,
      status: "completed",
      checkId: check.id,
      violationsCount: updatedCheck?.violations_found || 0,
      complianceScore: updatedCheck?.compliance_score || 100,
      riskScore: updatedCheck?.risk_score || 0,
      lastSyncAt: nowStr,
    });
  } catch (error: any) {
    console.error("Payroll sync error:", error);
    // Attempt to extract userId if it was resolved
    try {
      const { userId } = await auth();
      if (userId) {
        recordMergeError(userId, error?.message || "SyncError");
      }
    } catch (_) {}
    return NextResponse.json(
      { error: error?.message || "Internal server error during payroll sync" },
      { status: 500 }
    );
  }
}

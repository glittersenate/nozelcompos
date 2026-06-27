import { NextResponse, type NextRequest } from "next/server";
import { render } from "@react-email/render";
import { resend, FROM_EMAIL } from "@/lib/email/resend-client";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { createComplianceCheck, getComplianceCheck, updateUser, incrementTrialChecks } from "@/lib/db/queries";
import { decrypt } from "@/lib/encryption";
import { MergeInputAdapter } from "@/lib/payroll-adapters/merge-input-adapter";
import { analyzePayrollCompliance } from "@/lib/compliance-analyzer";
import SyncSummaryEmail from "@/lib/email/templates/sync-summary";
import type { User } from "@/types/database";
import { getTrialStatus } from "@/lib/auth-utils";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    // 1. Verify Authorization header matches CRON_SECRET
    const authHeader = req.headers.get("Authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Fetch all users connected to Merge
    const { data: users, error: usersError } = await supabaseAdmin
      .from("users")
      .select("*")
      .not("merge_account_token", "is", null);

    if (usersError) {
      console.error("Error fetching users for Merge cron:", usersError);
      throw usersError;
    }

    const userList = (users ?? []) as User[];
    console.log(`Found ${userList.length} users with Merge integration to sync.`);

    let successCount = 0;
    let failureCount = 0;
    const errors: string[] = [];

    // 3. Process each user's sync
    for (const user of userList) {
      try {
        if (!user.merge_account_token) continue;

        // Decrypt token
        const accountToken = decrypt(user.merge_account_token);

        // Enforce trial/subscription entitlement checks
        const trialStatus = await getTrialStatus(user);
        if (!trialStatus.canPerformCheck) {
          console.log(`Skipping automated sync for user ${user.id} (entitlement check failed)`);
          continue;
        }

        // Fetch payroll and run compliance checking
        const employeeRecords = await MergeInputAdapter.transformToEmployeeRecords(accountToken);

        if (!employeeRecords || employeeRecords.length === 0) {
          throw new Error("No payroll records returned from Merge API");
        }

        // Create Compliance Check in DB
        const check = await createComplianceCheck({
          user_id: user.id,
          file_name: `Automated Sync - ${new Date().toLocaleDateString()}`,
          total_employees: employeeRecords.length,
          violations_found: 0,
          raw_data: employeeRecords,
          violations: null,
          batch_id: null,
          source: "merge",
        });

        // Run compliance analysis
        await analyzePayrollCompliance(check.id, user.id);

        // Increment trial checks if user is on trial
        if (user.subscription_status === "trial") {
          await incrementTrialChecks(user.id);
        }

        // Update last_sync_at in user profile
        const nowStr = new Date().toISOString();
        await updateUser(user.id, {
          last_sync_at: nowStr,
        });

        // Fetch check again to get compiled stats
        const finalCheck = await getComplianceCheck(check.id, user.id);

        successCount++;

        // Send Email notification if enabled
        if (user.email_notifications_enabled && finalCheck) {
          const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
          const checkUrl = `${appUrl}/dashboard/results/${finalCheck.id}`;

          const emailHtml = await render(
            SyncSummaryEmail({
              userName: user.name || "User",
              totalEmployees: finalCheck.total_employees,
              violationsFound: finalCheck.violations_found,
              complianceScore: finalCheck.compliance_score || 100,
              checkUrl,
              provider: user.payroll_provider || "Merge Integration",
            })
          );

          await resend.emails.send({
            from: FROM_EMAIL,
            to: user.email,
            subject: `Payroll Compliance Sync: ${finalCheck.violations_found} issues found`,
            html: emailHtml,
          });
        }
      } catch (err: any) {
        console.error(`Sync failed for user ${user.id}:`, err);
        failureCount++;
        errors.push(`User ${user.id}: ${err?.message || String(err)}`);

        // Send error notification email to user if enabled
        if (user.email_notifications_enabled) {
          try {
            const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
            const emailHtml = await render(
              SyncSummaryEmail({
                userName: user.name || "User",
                totalEmployees: 0,
                violationsFound: 0,
                complianceScore: 0,
                checkUrl: `${appUrl}/dashboard`,
                provider: user.payroll_provider || "Merge Integration",
                error: `Automated payroll sync failed: ${err?.message || "Internal error fetching provider data. Please try connecting your provider again."}`,
              })
            );

            await resend.emails.send({
              from: FROM_EMAIL,
              to: user.email,
              subject: `Payroll Compliance Sync Failed`,
              html: emailHtml,
            });
          } catch (emailErr) {
            console.error("Failed to send error notification email:", emailErr);
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      processed: userList.length,
      successCount,
      failureCount,
      errors,
    });
  } catch (error: any) {
    console.error("Merge sync cron global error:", error);
    return NextResponse.json({ error: error?.message || "Internal server error" }, { status: 500 });
  }
}

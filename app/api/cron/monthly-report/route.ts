import { NextResponse } from "next/server";
import { render } from "@react-email/render";
import { resend, FROM_EMAIL } from "@/lib/email/resend-client";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { getMonthlyUserStats, getMonthlyViolationStats } from "@/lib/db/queries";
import MonthlySummaryEmail from "@/lib/email/templates/monthly-summary";
import type { User } from "@/types/database";

async function sendMonthlyReports() {
  console.log("Starting monthly email report generation...");

  const today = new Date();
  const currentDayOfMonth = today.getDate();
  console.log(`Today is day ${currentDayOfMonth} of the month.`);

  // Query users with email notifications enabled and matching report delivery day
  const { data: users, error: usersError } = await supabaseAdmin
    .from("users")
    .select("*")
    .eq("email_notifications_enabled", true)
    .eq("monthly_report_day", currentDayOfMonth)
    .eq("subscription_status", "active");

  if (usersError) {
    console.error("Error fetching users for monthly report:", usersError);
    throw usersError;
  }

  const userList = (users ?? []) as User[];
  console.log(`Found ${userList.length} users scheduled for monthly report today`);

  let successCount = 0;
  let failureCount = 0;
  const errors: string[] = [];

  // Process users in parallel
  const emailPromises = userList.map(async (user) => {
    try {
      // Get MONTHLY user stats (last 30 days)
      const userStats = await getMonthlyUserStats(user.id);
      const violationStats = await getMonthlyViolationStats(user.id);

      const criticalViolations = violationStats.by_severity.critical || 0;

      // Render email HTML using monthly template
      const emailHtml = await render(
        MonthlySummaryEmail({
          userName: user.name || "User",
          totalChecks: userStats.total_checks,
          totalViolations: userStats.total_violations,
          avgComplianceScore: userStats.avg_compliance_score,
          criticalViolations,
          dashboardUrl: `${
            process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
          }/dashboard`,
        })
      );

      // Send email via Resend
      const response = await resend.emails.send({
        from: FROM_EMAIL,
        to: user.email,
        subject: "Your Monthly Compliance Executive Report",
        html: emailHtml,
      });

      if (response.error) {
        throw new Error(`Resend error: ${response.error.message}`);
      }

      console.log(`Monthly report sent to ${user.email}`);
      return { success: true, email: user.email };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error";
      console.error(`Failed to send monthly report to ${user.email}:`, errorMsg);
      errors.push(`${user.email}: ${errorMsg}`);
      return { success: false, email: user.email, error: errorMsg };
    }
  });

  // Execute all email sends
  const results = await Promise.allSettled(emailPromises);

  results.forEach((result) => {
    if (result.status === "fulfilled") {
      if (result.value.success) {
        successCount++;
      } else {
        failureCount++;
      }
    } else {
      failureCount++;
      errors.push(`Promise rejected: ${result.reason}`);
    }
  });

  console.log(
    `Monthly email report completed: ${successCount} sent, ${failureCount} failed`
  );

  return {
    success: true,
    message: "Monthly email report completed",
    totalUsers: userList.length,
    successCount,
    failureCount,
    errors: errors.length > 0 ? errors : undefined,
  };
}

// GET handler for Vercel Cron (query param auth)
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const secret = searchParams.get("secret");

    if (secret !== process.env.CRON_SECRET) {
      console.error("Unauthorized cron request");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await sendMonthlyReports();
    return NextResponse.json(result);
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Unknown error";
    console.error("Cron job error:", errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}

// POST handler with Bearer token auth
export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    const expectedAuth = `Bearer ${process.env.CRON_SECRET}`;

    if (authHeader !== expectedAuth) {
      console.error("Unauthorized cron request");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await sendMonthlyReports();
    return NextResponse.json(result);
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Unknown error";
    console.error("Cron job error:", errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}

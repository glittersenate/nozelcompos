import { NextResponse } from "next/server";
import { render } from "@react-email/render";
import { resend, FROM_EMAIL } from "@/lib/email/resend-client";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { getWeeklyUserStats, getWeeklyViolationStats } from "@/lib/db/queries";
import WeeklySummaryEmail from "@/lib/email/templates/weekly-summary";
import type { User } from "@/types/database";

async function sendWeeklyReports() {
  console.log("Starting weekly email report generation...");

  // Query all users with email notifications enabled and active/trial subscriptions
  const { data: users, error: usersError } = await supabaseAdmin
    .from("users")
    .select("*")
    .eq("email_notifications_enabled", true)
    .in("subscription_status", ["active", "trial"]);

  if (usersError) {
    console.error("Error fetching users:", usersError);
    throw usersError;
  }

  const userList = (users ?? []) as User[];
  console.log(`Found ${userList.length} users to send emails to`);

  let successCount = 0;
  let failureCount = 0;
  const errors: string[] = [];

  // Process users in parallel with Promise.allSettled for better error handling
  const emailPromises = userList.map(async (user) => {
    try {
      // Get WEEKLY user stats (last 7 days)
      const userStats = await getWeeklyUserStats(user.id);
      const violationStats = await getWeeklyViolationStats(user.id);

      const criticalViolations = violationStats.by_severity.critical || 0;

      // Render email template
      const emailHtml = await render(
        WeeklySummaryEmail({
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

      // Send email
      const response = await resend.emails.send({
        from: FROM_EMAIL,
        to: user.email,
        subject: "Your Weekly Compliance Summary",
        html: emailHtml,
      });

      if (response.error) {
        throw new Error(`Resend error: ${response.error.message}`);
      }

      console.log(`Email sent to ${user.email}`);
      return { success: true, email: user.email };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error";
      console.error(`Failed to send email to ${user.email}:`, errorMsg);
      errors.push(`${user.email}: ${errorMsg}`);
      return { success: false, email: user.email, error: errorMsg };
    }
  });

  // Execute all email sends in parallel
  const results = await Promise.allSettled(emailPromises);

  // Count successes and failures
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
    `Weekly email report completed: ${successCount} sent, ${failureCount} failed`
  );

  return {
    success: true,
    message: "Weekly email report completed",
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

    const result = await sendWeeklyReports();
    return NextResponse.json(result);
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Unknown error";
    console.error("Cron job error:", errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}

// POST handler with Bearer token auth (alternative method)
export async function POST(req: Request) {
  try {
    // Verify authorization
    const authHeader = req.headers.get("authorization");
    const expectedAuth = `Bearer ${process.env.CRON_SECRET}`;

    if (authHeader !== expectedAuth) {
      console.error("Unauthorized cron request");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await sendWeeklyReports();
    return NextResponse.json(result);
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Unknown error";
    console.error("Cron job error:", errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}

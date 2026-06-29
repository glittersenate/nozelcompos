import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import {
  getUser,
  getRecentChecks,
  getUserStats,
  getSyncHistory,
} from "@/lib/db/queries";
import { DashboardClient } from "@/components/dashboard-client";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  // Resolve the user record
  const user = await getUser(userId);

  if (!user) {
    redirect("/not-authorized");
  }

  // Fetch all statistics and history elements
  const [recentChecks, stats, syncHistory, clerkUser] = await Promise.all([
    getRecentChecks(userId, 20),
    getUserStats(userId),
    getSyncHistory(userId, 5),
    (async () => {
      try {
        return await currentUser();
      } catch (err) {
        console.error("[dashboard] currentUser() greeting query failed", err);
        return null;
      }
    })(),
  ]);

  return (
    <DashboardClient
      userId={userId}
      initialUser={{
        payroll_provider: user.payroll_provider,
        merge_account_token: user.merge_account_token,
        last_sync_at: user.last_sync_at,
        subscription_status: user.subscription_status,
      }}
      initialStats={{
        total_checks: stats.total_checks,
        total_violations: stats.total_violations,
        avg_compliance_score: stats.avg_compliance_score,
        avg_risk_score: stats.avg_risk_score,
      }}
      initialSyncHistory={syncHistory.map((s) => ({
        id: s.id,
        created_at: s.created_at,
        total_employees: s.total_employees,
        violations_found: s.violations_found,
      }))}
      initialRecentChecks={recentChecks.map((c) => ({
        id: c.id,
        batch_id: c.batch_id,
        file_name: c.file_name,
        source: c.source,
        total_employees: c.total_employees,
        compliance_score: c.compliance_score,
      }))}
      clerkFirstName={clerkUser?.firstName || null}
    />
  );
}
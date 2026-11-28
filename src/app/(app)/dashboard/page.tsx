import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import {
  getUser,
  getRecentChecks,
  getUserStats,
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
  const [recentChecks, stats, clerkUser] = await Promise.all([
    getRecentChecks(userId, 20),
    getUserStats(userId),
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
      initialStats={{
        total_checks: stats.total_checks,
        total_violations: stats.total_violations,
        avg_compliance_score: stats.avg_compliance_score,
        avg_risk_score: stats.avg_risk_score,
      }}
      initialRecentChecks={recentChecks.map((c) => ({
        id: c.id,
        batch_id: c.batch_id,
        file_name: c.file_name,
        total_employees: c.total_employees,
        compliance_score: c.compliance_score,
      }))}
      clerkFirstName={clerkUser?.firstName || null}
    />
  );
}

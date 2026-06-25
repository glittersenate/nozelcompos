import { redirect } from "next/navigation";
import Link from "next/link";
import { auth, currentUser } from "@clerk/nextjs/server";
import {
  getUser,
  getRecentChecks,
  getUserStats,
  createUser,
} from "@/lib/db/queries";
import { CSVUpload } from "@/components/csv-upload";
import { ConnectCard } from "@/components/connect-card";
import { DashboardNav } from "@/app/_components/DashboardNav";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  FileText,
  AlertTriangle,
  TrendingUp,
  Shield,
} from "lucide-react";

export default async function DashboardPage() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  // Resolve the user record (and create one on first sign-in) before
  // kicking off the rest of the data fetching — the user row is
  // cheap, sequential, and required before any user-scoped queries
  // make sense.
  let user = await getUser(userId);

  if (!user) {
    // First sign-in path: ask Clerk for the profile once, then create
    // the DB row. Wrapped in a try/catch so a Clerk hiccup doesn't
    // 500 the entire dashboard — a missing user record is recoverable
    // on next sign-in via the webhook handler.
    let clerkProfile: Awaited<ReturnType<typeof currentUser>> | null = null;
    try {
      clerkProfile = await currentUser();
    } catch (err) {
      console.error("[dashboard] currentUser() failed during user create", err);
    }

    if (clerkProfile) {
      user = await createUser({
        id: userId,
        email: clerkProfile.emailAddresses[0]?.emailAddress || "",
        name: clerkProfile.fullName || null,
        trial_started_at: new Date().toISOString(),
        trial_checks_used: 0,
        subscription_status: "trial" as const,
        dodo_payment_id: null,
        email_notifications_enabled: true,
      });
    }
  }

  if (!user) {
    redirect("/sign-in");
  }

  // Fire all remaining data fetches in parallel. `currentUser()` here
  // is only used for the greeting (`.firstName`), and we wrap it in a
  // try/catch so a Clerk outage degrades to "Welcome back." instead
  // of a 500. Each call independently resolves; the slowest wins.
  const [recentChecks, stats, clerkUser] = await Promise.all([
    getRecentChecks(userId, 5),
    getUserStats(userId),
    (async () => {
      try {
        return await currentUser();
      } catch (err) {
        console.error("[dashboard] currentUser() for greeting failed", err);
        return null;
      }
    })(),
  ]);

  return (
    <div className="min-h-screen bg-background">
      <DashboardNav />

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        {/* Page header */}
        <div className="mb-12 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Dashboard
            </p>
            <h1 className="text-balance text-3xl font-medium tracking-tight sm:text-4xl">
              {clerkUser?.firstName
                ? `Welcome back, ${clerkUser.firstName}.`
                : "Welcome back."}
            </h1>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="mb-12 grid gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          <Card className="rounded-none border-0 bg-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                Total checks
              </CardTitle>
              <FileText className="h-3.5 w-3.5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                {stats.total_checks}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">All time</p>
            </CardContent>
          </Card>

          <Card className="rounded-none border-0 bg-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                Violations found
              </CardTitle>
              <AlertTriangle className="h-3.5 w-3.5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                {stats.total_violations}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Across all checks
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-none border-0 bg-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                Avg compliance score
              </CardTitle>
              <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                {stats.avg_compliance_score.toFixed(1)}%
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Overall performance
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-none border-0 bg-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                Avg risk score
              </CardTitle>
              <Shield className="h-3.5 w-3.5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                {stats.avg_risk_score === null
                  ? "—"
                  : stats.avg_risk_score.toFixed(0)}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {stats.avg_risk_score === null
                  ? "No data yet"
                  : stats.avg_risk_score <= 30
                    ? "Low"
                    : stats.avg_risk_score <= 70
                      ? "Moderate"
                      : "High"}
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-12 lg:grid-cols-2">
          {/* Upload Section */}
          <div className="space-y-4">
            <h2 className="text-base font-medium tracking-tight">
              Run a compliance check
            </h2>
            <CSVUpload />
          </div>

          {/* Recent Checks */}
          <div className="space-y-4">
            <h2 className="text-base font-medium tracking-tight">
              Recent checks
            </h2>
            <Card>
              <CardHeader>
                <CardTitle className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                  Check history
                </CardTitle>
              </CardHeader>
              <CardContent>
                {recentChecks.length === 0 ? (
                  <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 text-center">
                    <FileText className="h-7 w-7 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      No checks yet.
                    </p>
                    <p className="max-w-xs text-xs text-muted-foreground">
                      Drop in a payroll CSV — we'll catch any California wage
                      or hour issues before your next pay run.
                    </p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                          File name
                        </TableHead>
                        <TableHead className="text-right text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                          Employees
                        </TableHead>
                        <TableHead className="text-right text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                          Score
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentChecks.map((check) => (
                        <TableRow
                          key={check.id}
                          className="hover:bg-accent transition-colors"
                        >
                          <TableCell className="font-medium">
                            <Link
                              href={
                                check.batch_id
                                  ? `/dashboard/results/batch/${check.batch_id}`
                                  : `/dashboard/results/${check.id}`
                              }
                              className="hover:underline"
                            >
                              {check.file_name}
                              {check.batch_id && (
                                <Badge
                                  variant="outline"
                                  className="ml-2 text-[10px] font-normal uppercase tracking-[0.22em]"
                                >
                                  Batch
                                </Badge>
                              )}
                            </Link>
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums">
                            {check.total_employees}
                          </TableCell>
                          <TableCell className="text-right">
                            {check.compliance_score !== null ? (
                              <span className="font-mono tabular-nums">
                                {check.compliance_score.toFixed(0)}%
                              </span>
                            ) : (
                              <span className="text-muted-foreground">
                                Pending
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Connect — payroll provider support */}
        <div className="mt-16">
          <ConnectCard />
        </div>
      </main>
    </div>
  );
}
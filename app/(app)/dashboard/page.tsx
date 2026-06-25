import { redirect } from "next/navigation";
import Link from "next/link";
import { auth, currentUser } from "@clerk/nextjs/server";
import {
  getUser,
  getComplianceChecks,
  getUserStats,
  createUser,
} from "@/lib/db/queries";
import { formatTrialBanner, getTrialStatus } from "@/lib/auth-utils";
import { CSVUpload } from "@/components/csv-upload";
import { UserProfile } from "@/components/user-profile";
import { UpgradeButton } from "@/components/upgrade-button";
import {
  Card,
  CardContent,
  CardDescription,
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
import { Button } from "@/components/ui/button";
import {
  FileText,
  AlertTriangle,
  TrendingUp,
  BookOpen,
  Shield,
} from "lucide-react";

export default async function DashboardPage() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const clerkUser = await currentUser();
  let user = await getUser(userId);

  // Create user in database if they don't exist yet
  if (!user && clerkUser) {
    user = await createUser({
      id: userId,
      email: clerkUser.emailAddresses[0]?.emailAddress || "",
      name: clerkUser.fullName || null,
      trial_started_at: new Date().toISOString(),
      trial_checks_used: 0,
      subscription_status: "trial" as const,
      dodo_payment_id: null,
      email_notifications_enabled: true,
    });
  }

  if (!user) {
    redirect("/sign-in");
  }

  // Check and enforce trial expiration
  const trialStatus = await getTrialStatus(user);

  const recentChecks = await getComplianceChecks(userId, 5);
  const stats = await getUserStats(userId);
  const trialBanner = formatTrialBanner(user);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/dashboard"
            className="text-base font-medium tracking-tight text-foreground"
          >
            Nozel
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/docs"
              className="hidden text-sm text-muted-foreground transition-colors hover:text-foreground sm:inline-flex sm:items-center sm:gap-1.5"
            >
              <BookOpen className="h-4 w-4" />
              API docs
            </Link>
            <UserProfile />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Trial Banner */}
        {user.subscription_status !== "active" && (
          <div className="mb-8 rounded-md border border-border bg-card p-4">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div>
                  <p className="font-medium text-foreground">{trialBanner}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {user.subscription_status === "expired"
                      ? "Your trial has ended. Talk to sales to continue using Nozel."
                      : "Talk to sales to extend your workspace beyond the trial."}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <UpgradeButton size="sm" />
                <Link href="/dashboard/settings">
                  <Button variant="quiet" size="sm">
                    Settings
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Stats Cards */}
        <div className="mb-12 grid gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          <Card className="rounded-none border-0 bg-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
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
              <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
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
              <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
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
              <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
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
          <div>
            <h2 className="mb-4 text-base font-medium tracking-tight">
              Run a compliance check
            </h2>
            <CSVUpload disabled={user.subscription_status === "expired"} />
          </div>

          {/* Recent Checks */}
          <div>
            <h2 className="mb-4 text-base font-medium tracking-tight">
              Recent checks
            </h2>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-normal uppercase tracking-wider text-muted-foreground">
                  Check history
                </CardTitle>
                <CardDescription>
                  Your most recent compliance checks
                </CardDescription>
              </CardHeader>
              <CardContent>
                {recentChecks.length === 0 ? (
                  <div className="flex min-h-[200px] items-center justify-center text-center">
                    <div>
                      <FileText className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        No checks yet. Upload your first payroll CSV to get
                        started.
                      </p>
                    </div>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                          File name
                        </TableHead>
                        <TableHead className="text-right text-xs font-normal uppercase tracking-wider text-muted-foreground">
                          Employees
                        </TableHead>
                        <TableHead className="text-right text-xs font-normal uppercase tracking-wider text-muted-foreground">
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
                                  className="ml-2 text-[10px] font-normal uppercase tracking-wider"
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
      </main>
    </div>
  );
}
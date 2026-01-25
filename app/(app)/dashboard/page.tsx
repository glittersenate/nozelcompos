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
  BarChart3,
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
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold">
              <span className="bg-gradient-to-r from-purple-400 to-pink-600 bg-clip-text text-transparent">
                N
              </span>
              OZEL
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/docs">
              <Button variant="outline" size="sm" className="gap-2">
                <BookOpen className="h-4 w-4" />
                API Access
              </Button>
            </Link>
            <UserProfile />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Trial Banner */}
        {user.subscription_status !== "active" && (
          <div className="mb-6 rounded-lg border border-purple-500/20 bg-purple-500/10 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-purple-500/20 p-2">
                  <AlertTriangle className="h-5 w-5 text-purple-400" />
                </div>
                <div>
                  <p className="font-medium text-purple-400">{trialBanner}</p>
                  <p className="text-sm text-muted-foreground">
                    {user.subscription_status === "expired"
                      ? "Your trial has expired. Upgrade to Pro for unlimited compliance checks and priority support."
                      : "Upgrade to Pro for unlimited compliance checks and priority support."}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <UpgradeButton size="sm" />
                <Link href="/dashboard/settings">
                  <Button variant="outline" size="sm">
                    Settings
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Stats Cards */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Total Checks
              </CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total_checks}</div>
              <p className="text-xs text-muted-foreground">All time</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Violations Found
              </CardTitle>
              <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total_violations}</div>
              <p className="text-xs text-muted-foreground">Across all checks</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Avg Compliance Score
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stats.avg_compliance_score.toFixed(1)}%
              </div>
              <p className="text-xs text-muted-foreground">
                Overall performance
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Avg Risk Score
              </CardTitle>
              <Shield
                className={`h-4 w-4 ${
                  stats.avg_risk_score === null
                    ? "text-muted-foreground"
                    : stats.avg_risk_score <= 30
                      ? "text-green-500"
                      : stats.avg_risk_score <= 70
                        ? "text-yellow-500"
                        : "text-red-500"
                }`}
              />
            </CardHeader>
            <CardContent>
              <div
                className={`text-2xl font-bold ${
                  stats.avg_risk_score === null
                    ? "text-muted-foreground"
                    : stats.avg_risk_score <= 30
                      ? "text-green-500"
                      : stats.avg_risk_score <= 70
                        ? "text-yellow-500"
                        : "text-red-500"
                }`}
              >
                {stats.avg_risk_score === null
                  ? "N/A"
                  : stats.avg_risk_score.toFixed(0)}
              </div>
              <p className="text-xs text-muted-foreground">
                {stats.avg_risk_score === null
                  ? "No data yet"
                  : stats.avg_risk_score <= 30
                    ? "Low Risk"
                    : stats.avg_risk_score <= 70
                      ? "Moderate Risk"
                      : "High Risk"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Checks Remaining
              </CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {user.subscription_status === "active"
                  ? "∞"
                  : Math.max(0, 3 - user.trial_checks_used)}
              </div>
              <p className="text-xs text-muted-foreground">
                {user.subscription_status === "active"
                  ? "Unlimited"
                  : "In trial"}
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Upload Section */}
          <div>
            <h2 className="mb-4 text-2xl font-bold">Run Compliance Check</h2>
            <CSVUpload disabled={user.subscription_status === "expired"} />
          </div>

          {/* Recent Checks */}
          <div>
            <h2 className="mb-4 text-2xl font-bold">Recent Checks</h2>
            <Card>
              <CardHeader>
                <CardTitle>Check History</CardTitle>
                <CardDescription>
                  Your most recent compliance checks
                </CardDescription>
              </CardHeader>
              <CardContent>
                {recentChecks.length === 0 ? (
                  <div className="flex min-h-[200px] items-center justify-center text-center">
                    <div>
                      <FileText className="mx-auto mb-2 h-12 w-12 text-muted-foreground" />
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
                        <TableHead>File Name</TableHead>
                        <TableHead className="text-right">Employees</TableHead>
                        <TableHead className="text-right">Score</TableHead>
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
                                  className="ml-2 text-xs"
                                >
                                  Batch
                                </Badge>
                              )}
                            </Link>
                          </TableCell>
                          <TableCell className="text-right">
                            {check.total_employees}
                          </TableCell>
                          <TableCell className="text-right">
                            {check.compliance_score !== null ? (
                              <Badge
                                variant={
                                  check.compliance_score >= 90
                                    ? "default"
                                    : "destructive"
                                }
                              >
                                {check.compliance_score.toFixed(0)}%
                              </Badge>
                            ) : (
                              <Badge variant="outline">Pending</Badge>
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

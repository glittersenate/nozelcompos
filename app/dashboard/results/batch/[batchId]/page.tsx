import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
  getBatchUpload,
  getComplianceChecksByBatch,
  getUser,
} from "@/lib/db/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, FileText, CheckCircle } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";

interface BatchResultsPageProps {
  params: {
    batchId: string;
  };
}

export default async function BatchResultsPage({
  params,
}: BatchResultsPageProps) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const batch = await getBatchUpload(params.batchId, userId);
  if (!batch) redirect("/dashboard");

  const checks = await getComplianceChecksByBatch(params.batchId, userId);
  const user = await getUser(userId);
  if (!user) redirect("/sign-in");

  // Aggregate statistics
  const totalEmployees = checks.reduce((sum, c) => sum + c.total_employees, 0);
  const totalViolations = checks.reduce(
    (sum, c) => sum + c.violations_found,
    0
  );
  const avgComplianceScore =
    checks.length > 0
      ? checks.reduce((sum, c) => sum + (c.compliance_score || 0), 0) /
        checks.length
      : 0;

  const severityBreakdown = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };

  checks.forEach((check) => {
    if (check.violations) {
      const bySeverity = check.violations.by_severity || {};
      severityBreakdown.critical += bySeverity.critical || 0;
      severityBreakdown.high += bySeverity.high || 0;
      severityBreakdown.medium += bySeverity.medium || 0;
      severityBreakdown.low += bySeverity.low || 0;
    }
  });

  return (
    <div className="min-h-screen bg-background">
      <div className="container py-8">
        <div className="mb-8 flex items-center justify-between">
          <Link href="/dashboard">
            <Button variant="ghost" size="sm" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Button>
          </Link>
        </div>

        <div className="space-y-6">
          <Card className="p-6 border-purple-500/20">
            <div className="space-y-2">
              <h1 className="text-3xl font-bold">Batch Analysis Results</h1>
              <p className="text-muted-foreground">
                {new Date(batch.created_at).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
          </Card>

          {/* Batch Stats */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">
                  Total Files
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{batch.total_files}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">
                  Total Employees
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{totalEmployees}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">
                  Total Violations
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-500">
                  {totalViolations}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">
                  Avg Compliance Score
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-500">
                  {avgComplianceScore.toFixed(1)}%
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Aggregated Violations Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle>Combined Violations by Severity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-4">
                <div className="flex items-center gap-2">
                  <Badge variant="destructive">Critical</Badge>
                  <span className="font-semibold">
                    {severityBreakdown.critical}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className="text-orange-500 border-orange-500"
                  >
                    High
                  </Badge>
                  <span className="font-semibold">
                    {severityBreakdown.high}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className="text-yellow-500 border-yellow-500"
                  >
                    Medium
                  </Badge>
                  <span className="font-semibold">
                    {severityBreakdown.medium}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">Low</Badge>
                  <span className="font-semibold">{severityBreakdown.low}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Individual File Results */}
          <Card>
            <CardHeader>
              <CardTitle>Individual File Results</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {checks.map((check) => (
                  <Link key={check.id} href={`/dashboard/results/${check.id}`}>
                    <div className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent transition-colors">
                      <div className="flex items-center gap-3">
                        <FileText className="h-5 w-5 text-purple-400" />
                        <div>
                          <p className="font-medium">{check.file_name}</p>
                          <p className="text-sm text-muted-foreground">
                            {check.total_employees} employees •{" "}
                            {check.violations_found} violations
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge
                          variant={
                            check.compliance_score &&
                            check.compliance_score >= 90
                              ? "default"
                              : "destructive"
                          }
                        >
                          {check.compliance_score?.toFixed(0)}% compliant
                        </Badge>
                        <CheckCircle className="h-5 w-5 text-green-500" />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

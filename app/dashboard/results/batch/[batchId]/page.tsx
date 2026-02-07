import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
  getBatchUpload,
  getComplianceChecksByBatch,
  getViolationsByBatch,
  getUser,
} from "@/lib/db/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, FileText, CheckCircle } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { RiskScoreCard } from "@/components/risk-score-card";
import { ViolationsTable } from "@/components/violations-table";
import { ExportPDFButton } from "@/components/export-pdf-button";
import { DownloadBatchCorrectionsButton } from "@/components/download-batch-corrections-button";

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
  const violations = await getViolationsByBatch(params.batchId, userId);
  const user = await getUser(userId);
  if (!user) redirect("/sign-in");

  // Aggregate statistics
  const totalEmployees = checks.reduce((sum, c) => sum + c.total_employees, 0);
  const totalViolations = checks.reduce(
    (sum, c) => sum + c.violations_found,
    0,
  );

  const complianceScores = checks
    .map((c) => c.compliance_score)
    .filter((s): s is number => s !== null && s !== undefined);
  const avgComplianceScore =
    complianceScores.length > 0
      ? complianceScores.reduce((sum, s) => sum + s, 0) /
        complianceScores.length
      : 0;

  const riskScores = checks
    .map((c) => c.risk_score)
    .filter((s): s is number => s !== null && s !== undefined);
  const avgRiskScore =
    riskScores.length > 0
      ? Math.round(
          riskScores.reduce((sum, s) => sum + s, 0) / riskScores.length,
        )
      : null;

  const severityBreakdown = violations.reduce(
    (acc, v) => {
      const sev = v.severity as keyof typeof acc;
      if (sev in acc) acc[sev] += 1;
      return acc;
    },
    { critical: 0, high: 0, medium: 0, low: 0 },
  );

  const isCompleted = batch.status === "completed";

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

          {/* Export buttons */}
          {isCompleted && (
            <div className="flex items-center gap-2">
              <DownloadBatchCorrectionsButton
                batchId={batch.id}
                totalFiles={batch.total_files}
                violations={violations}
              />
            </div>
          )}
        </div>

        <div className="space-y-6">
          {/* Batch summary card */}
          <Card className="p-6 border-purple-500/20">
            <div className="flex items-start justify-between">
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
              <Badge
                variant={
                  batch.status === "completed"
                    ? "default"
                    : batch.status === "processing"
                      ? "secondary"
                      : "destructive"
                }
              >
                {batch.status}
              </Badge>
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
                <p className="text-xs text-muted-foreground">
                  {batch.completed_files} completed
                  {batch.failed_files > 0 && ` · ${batch.failed_files} failed`}
                </p>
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

          {/* Risk score */}
          {avgRiskScore !== null && <RiskScoreCard riskScore={avgRiskScore} />}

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

          {/* Aggregated violations table */}
          {violations.length > 0 && <ViolationsTable violations={violations} />}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { ComplianceCheck, BatchUpload, Violation } from "@/types/database";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, FileText, CheckCircle } from "lucide-react";
import Link from "next/link";
import { RiskScoreCard } from "@/components/risk-score-card";
import { ViolationsTable } from "@/components/violations-table";
import { DownloadBatchCorrectionsButton } from "@/components/download-batch-corrections-button";
import { BatchProgressIndicator } from "@/components/batch-progress-indicator";
import { Skeleton } from "@/components/ui/skeleton";

interface BatchResultsClientProps {
  batch: BatchUpload;
  initialChecks: ComplianceCheck[];
  initialViolations: Violation[];
  isProcessing: boolean;
}

export function BatchResultsClient({
  batch,
  initialChecks,
  initialViolations,
}: BatchResultsClientProps) {
  const router = useRouter();

  // Derive processing state from the latest checks prop (refreshed by router.refresh())
  const isProcessing = useMemo(
    () => initialChecks.some((c) => c.processing_time_seconds === null),
    [initialChecks],
  );

  const onComplete = useCallback(() => {
    // Refresh the page to get the latest server-rendered data.
    // isProcessing will re-derive from the updated initialChecks prop,
    // so progress UI stays visible until ALL checks finish.
    router.refresh();
  }, [router]);

  // Find checks that are still processing
  const processingChecks = initialChecks.filter(
    (c) => c.processing_time_seconds === null,
  );

  // Aggregate statistics
  const totalEmployees = initialChecks.reduce(
    (sum, c) => sum + c.total_employees,
    0,
  );
  const totalViolations = initialChecks.reduce(
    (sum, c) => sum + c.violations_found,
    0,
  );

  const complianceScores = initialChecks
    .map((c) => c.compliance_score)
    .filter((s): s is number => s !== null && s !== undefined);
  const avgComplianceScore =
    complianceScores.length > 0
      ? complianceScores.reduce((sum, s) => sum + s, 0) /
        complianceScores.length
      : 0;

  const riskScores = initialChecks
    .map((c) => c.risk_score)
    .filter((s): s is number => s !== null && s !== undefined);
  const avgRiskScore =
    riskScores.length > 0
      ? Math.round(
          riskScores.reduce((sum, s) => sum + s, 0) / riskScores.length,
        )
      : null;

  const severityBreakdown = initialViolations.reduce(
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
          {isCompleted && !isProcessing && (
            <div className="flex items-center gap-2">
              <DownloadBatchCorrectionsButton
                batchId={batch.id}
                totalFiles={batch.total_files}
                violations={initialViolations}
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
                {isProcessing ? "processing" : batch.status}
              </Badge>
            </div>
          </Card>

          {/* Progress indicators for processing checks */}
          {isProcessing && processingChecks.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg font-semibold">Processing Progress</h2>
              {processingChecks.map((check) => (
                <div key={check.id} className="space-y-1">
                  <p className="text-sm text-muted-foreground">
                    {check.file_name}
                  </p>
                  <BatchProgressIndicator
                    checkId={check.id}
                    onComplete={onComplete}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Batch Stats */}
          {isProcessing ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Card key={i}>
                  <CardHeader className="pb-2">
                    <Skeleton className="h-4 w-24" />
                  </CardHeader>
                  <CardContent>
                    <Skeleton className="h-8 w-16" />
                    <Skeleton className="h-3 w-32 mt-2" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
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
                    {batch.failed_files > 0 &&
                      ` · ${batch.failed_files} failed`}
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
          )}

          {/* Risk score */}
          {!isProcessing && avgRiskScore !== null && (
            <RiskScoreCard riskScore={avgRiskScore} />
          )}

          {/* Aggregated Violations Breakdown */}
          {!isProcessing && (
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
                    <span className="font-semibold">
                      {severityBreakdown.low}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Individual File Results */}
          {!isProcessing && (
            <Card>
              <CardHeader>
                <CardTitle>Individual File Results</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {initialChecks.map((check) => (
                    <Link
                      key={check.id}
                      href={`/dashboard/results/${check.id}`}
                    >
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
          )}

          {/* Aggregated violations table */}
          {!isProcessing && initialViolations.length > 0 && (
            <ViolationsTable violations={initialViolations} />
          )}
        </div>
      </div>
    </div>
  );
}

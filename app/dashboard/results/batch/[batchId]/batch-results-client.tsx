"use client";

import { useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { ComplianceCheck, BatchUpload, Violation } from "@/types/database";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, FileText } from "lucide-react";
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
            <Button variant="tertiary" size="sm" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to dashboard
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

        <div className="space-y-8">
          {/* Batch summary */}
          <div className="space-y-2 border-b border-border pb-6">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Batch analysis
            </p>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h1 className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
                {batch.total_files} files
              </h1>
              <Badge variant="outline" className="text-[10px] font-normal uppercase tracking-wider">
                {isProcessing ? "Processing" : batch.status}
              </Badge>
            </div>
            <p className="font-mono text-xs text-muted-foreground">
              {new Date(batch.created_at).toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
              {" · "}
              {batch.completed_files} completed
              {batch.failed_files > 0 && ` · ${batch.failed_files} failed`}
            </p>
          </div>

          {/* Progress indicators for processing checks */}
          {isProcessing && processingChecks.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                Processing progress
              </h2>
              {processingChecks.map((check) => (
                <div key={check.id} className="space-y-1">
                  <p className="text-sm text-foreground">{check.file_name}</p>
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
            <div className="grid gap-px overflow-hidden rounded-md border border-border bg-border md:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Card key={i} className="rounded-none border-0 bg-card">
                  <CardHeader className="pb-2">
                    <Skeleton className="h-4 w-24" />
                  </CardHeader>
                  <CardContent>
                    <Skeleton className="h-8 w-16" />
                    <Skeleton className="mt-2 h-3 w-32" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid gap-px overflow-hidden rounded-md border border-border bg-border md:grid-cols-2 lg:grid-cols-4">
              <Card className="rounded-none border-0 bg-card">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Total files
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                    {batch.total_files}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {batch.completed_files} completed
                    {batch.failed_files > 0 &&
                      ` · ${batch.failed_files} failed`}
                  </p>
                </CardContent>
              </Card>

              <Card className="rounded-none border-0 bg-card">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Total employees
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                    {totalEmployees}
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-none border-0 bg-card">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Total violations
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                    {totalViolations}
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-none border-0 bg-card">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Avg compliance score
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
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

          {/* Aggregated Violations Breakdown — single ink severity typography */}
          {!isProcessing && (
            <Card>
              <CardHeader>
                <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                  Combined violations by severity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-6 sm:grid-cols-4">
                  {[
                    { label: "Critical", count: severityBreakdown.critical },
                    { label: "High", count: severityBreakdown.high },
                    { label: "Medium", count: severityBreakdown.medium },
                    { label: "Low", count: severityBreakdown.low },
                  ].map((s) => (
                    <div key={s.label}>
                      <dt className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                        {s.label}
                      </dt>
                      <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-foreground">
                        {s.count}
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          )}

          {/* Individual File Results */}
          {!isProcessing && (
            <Card>
              <CardHeader>
                <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                  Individual file results
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-border">
                  {initialChecks.map((check) => (
                    <li key={check.id}>
                      <Link
                        href={`/dashboard/results/${check.id}`}
                        className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-accent/40"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {check.file_name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {check.total_employees} employees ·{" "}
                              {check.violations_found} violations
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 font-mono text-sm tabular-nums">
                          {check.compliance_score?.toFixed(0)}%
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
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
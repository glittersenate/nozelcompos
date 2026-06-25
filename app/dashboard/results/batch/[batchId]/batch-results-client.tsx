"use client";

import { useMemo, useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import type { ComplianceCheck, BatchUpload, Violation } from "@/types/database";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, FileText, MessageSquare } from "lucide-react";
import { ViolationsTable } from "@/components/violations-table";
import { DownloadBatchCorrectionsButton } from "@/components/download-batch-corrections-button";
import { BatchProgressIndicator } from "@/components/batch-progress-indicator";
import { Skeleton } from "@/components/ui/skeleton";
import { ComplianceChat } from "@/components/compliance-chat";
import { cn } from "@/lib/utils";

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
  const [showChat, setShowChat] = useState(true);

  // Derive processing state from the latest checks prop (refreshed by router.refresh())
  const isProcessing = useMemo(
    () => initialChecks.some((c) => c.processing_time_seconds === null),
    [initialChecks],
  );

  const onComplete = useCallback(() => {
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
    (sum, c) => c.violations_found,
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
      {/* Top bar — sticky, mirrors the dashboard / single-result top bar */}
      <div className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Back to dashboard"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Back to dashboard</span>
            </Link>
            <span aria-hidden className="hidden h-4 w-px bg-border sm:inline-block" />
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <Image
                src="/logo.png"
                alt=""
                width={30}
                height={30}
                priority
                className="h-[30px] w-[30px] saturate-0 opacity-90"
              />
              <span className="text-base font-medium tracking-tight">Nozel</span>
            </Link>
          </div>

          {!showChat && (
            <button
              type="button"
              onClick={() => setShowChat(true)}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground transition-colors hover:bg-accent"
              aria-label="Open Compliance Assistant"
            >
              <MessageSquare className="h-4 w-4" />
              <span className="hidden sm:inline">Compliance Assistant</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex">
        <div
          className={cn(
            "min-w-0 transition-[width] duration-200",
            showChat ? "w-[64%]" : "w-full",
          )}
        >
          <div className="mx-auto max-w-5xl space-y-10 px-6 py-8 sm:px-8 sm:py-10 lg:px-10">
            {/* Page header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                  Batch analysis
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-balance text-2xl font-medium tracking-tight sm:text-3xl">
                    {batch.total_files} files
                  </h1>
                  <Badge
                    variant="outline"
                    className="text-[10px] font-normal uppercase tracking-[0.22em]"
                  >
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

              {isCompleted && !isProcessing && (
                <DownloadBatchCorrectionsButton
                  batchId={batch.id}
                  totalFiles={batch.total_files}
                  violations={initialViolations}
                />
              )}
            </div>

            {/* Progress indicators for processing checks */}
            {isProcessing && processingChecks.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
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

            {/* At a glance — merged stats grid + severity breakdown */}
            {isProcessing ? (
              <Card>
                <CardHeader className="border-b border-border">
                  <CardTitle className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                    At a glance
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <dl className="grid grid-cols-2 divide-y divide-border border-0 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="px-6 py-4">
                        <Skeleton className="h-3 w-20" />
                        <Skeleton className="mt-3 h-8 w-16" />
                        <Skeleton className="mt-2 h-3 w-24" />
                      </div>
                    ))}
                  </dl>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader className="border-b border-border">
                  <CardTitle className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                    At a glance
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <dl className="grid grid-cols-2 divide-y divide-border border-0 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                    <div className="px-6 py-4">
                      <dt className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                        Files
                      </dt>
                      <dd className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-foreground">
                        {batch.total_files}
                      </dd>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {batch.completed_files} completed
                        {batch.failed_files > 0 &&
                          ` · ${batch.failed_files} failed`}
                      </p>
                    </div>

                    <div className="px-6 py-4">
                      <dt className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                        Employees
                      </dt>
                      <dd className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-foreground">
                        {totalEmployees}
                      </dd>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        across all files
                      </p>
                    </div>

                    <div className="px-6 py-4">
                      <dt className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                        Issues
                      </dt>
                      <dd className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-foreground">
                        {totalViolations}
                      </dd>
                      {totalViolations > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                          {severityBreakdown.critical > 0 && (
                            <span className="flex items-center gap-1.5 text-muted-foreground">
                              <span className="h-1.5 w-1.5 rounded-full bg-foreground" />
                              <span className="font-mono tabular-nums text-foreground">
                                {severityBreakdown.critical}
                              </span>
                              <span>critical</span>
                            </span>
                          )}
                          {severityBreakdown.high > 0 && (
                            <span className="flex items-center gap-1.5 text-muted-foreground">
                              <span className="h-1.5 w-1.5 rounded-full bg-foreground/60" />
                              <span className="font-mono tabular-nums text-foreground">
                                {severityBreakdown.high}
                              </span>
                              <span>high</span>
                            </span>
                          )}
                          {severityBreakdown.medium > 0 && (
                            <span className="flex items-center gap-1.5 text-muted-foreground">
                              <span className="h-1.5 w-1.5 rounded-full bg-foreground/35" />
                              <span className="font-mono tabular-nums text-foreground">
                                {severityBreakdown.medium}
                              </span>
                              <span>medium</span>
                            </span>
                          )}
                          {severityBreakdown.low > 0 && (
                            <span className="flex items-center gap-1.5 text-muted-foreground">
                              <span className="h-1.5 w-1.5 rounded-full bg-foreground/20" />
                              <span className="font-mono tabular-nums text-foreground">
                                {severityBreakdown.low}
                              </span>
                              <span>low</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="px-6 py-4">
                      <dt className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                        Avg posture
                      </dt>
                      <dd className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-foreground">
                        {avgComplianceScore.toFixed(1)}%
                      </dd>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        average compliance
                      </p>
                    </div>
                  </dl>
                </CardContent>
              </Card>
            )}

            {/* Individual File Results */}
            {!isProcessing && (
              <div>
                <h2 className="mb-4 text-base font-medium tracking-tight">
                  Files in this batch
                </h2>
                <Card>
                  <CardContent className="p-0">
                    <ul className="divide-y divide-border">
                      {initialChecks.map((check) => (
                        <li key={check.id}>
                          <Link
                            href={`/dashboard/results/${check.id}`}
                            className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-accent/40"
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
              </div>
            )}

            {/* Aggregated violations table — grouped by employee */}
            {!isProcessing && initialViolations.length > 0 && (
              <div>
                <h2 className="mb-4 text-base font-medium tracking-tight">
                  All violations
                </h2>
                <ViolationsTable violations={initialViolations} />
              </div>
            )}
          </div>
        </div>

        {/* Chat panel */}
        {showChat && initialChecks[0] && (
          <div className="w-[36%] border-l border-border">
            <div className="sticky top-14 h-[calc(100vh-3.5rem)]">
              <ComplianceChat
                analysisId={initialChecks[0].id}
                onClose={() => setShowChat(false)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
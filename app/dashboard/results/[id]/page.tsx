import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
  getComplianceCheck,
  getViolationsByCheck,
  getUser,
} from "@/lib/db/queries";
import { ViolationsTable } from "@/components/violations-table";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ExportPDFButton } from "@/components/export-pdf-button";
import { DownloadCorrectionsButton } from "@/components/download-corrections-button";
import { ResultsLayout } from "@/components/results-layout";

interface ResultsPageProps {
  params: {
    id: string;
  };
}

export default async function ResultsPage({ params }: ResultsPageProps) {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const check = await getComplianceCheck(params.id, userId);

  if (!check) {
    redirect("/dashboard");
  }

  let violations: any[] = [];
  try {
    violations = await getViolationsByCheck(params.id);
  } catch (e) {
    console.error("Error fetching violations:", e);
  }

  const user = await getUser(userId);

  if (!user) {
    redirect("/sign-in");
  }

  const checkDate = new Date(check.created_at).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  // Severity breakdown — drives the merged "At a glance" card below
  const severityBreakdown = {
    critical: violations.filter((v) => v.severity === "critical").length,
    high: violations.filter((v) => v.severity === "high").length,
    medium: violations.filter((v) => v.severity === "medium").length,
    low: violations.filter((v) => v.severity === "low").length,
  };

  const totalViolations =
    severityBreakdown.critical +
    severityBreakdown.high +
    severityBreakdown.medium +
    severityBreakdown.low;

  // Compliance wordmark — single ink
  const complianceLabel =
    check.compliance_score === null
      ? "Pending"
      : check.compliance_score > 50
        ? `${check.compliance_score}% compliant`
        : check.compliance_score > 0
          ? "At risk"
          : "High risk";

  const processingSeconds = check.processing_time_seconds ?? 0;

  return (
    <ResultsLayout analysisId={params.id}>
      <div className="space-y-10 px-6 py-8 sm:px-8 sm:py-10 lg:px-10">
        {/* Page header — file name, date, primary actions */}
        <div className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Compliance check
              </p>
              <h1 className="text-balance text-2xl font-medium tracking-tight sm:text-3xl">
                {check.file_name}
              </h1>
              <p className="font-mono text-xs text-muted-foreground">
                {checkDate}
              </p>
            </div>
            <div className="flex gap-2">
              <DownloadCorrectionsButton
                check={check}
                violations={violations}
              />
              <ExportPDFButton
                check={check}
                violations={violations}
                user={user}
              />
            </div>
          </div>
        </div>

        {/* At a glance — single dense card. HR managers want a quick read
            of (a) how many employees, (b) how many issues, (c) overall
            posture. The previous design spread this across two cards
            and asked the user to do the math; this one card does the
            math for them. */}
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
                  Employees
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-foreground">
                  {check.total_employees}
                </dd>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  in this pay run
                </p>
              </div>

              <div className="px-6 py-4">
                <dt className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                  Issues
                </dt>
                <dd className="mt-1.5 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-medium tabular-nums text-foreground">
                    {totalViolations}
                  </span>
                  {totalViolations > 0 && (
                    <span className="text-xs text-muted-foreground">
                      / {check.total_employees || totalViolations}
                    </span>
                  )}
                </dd>
                {/* Inline severity dots — the entire breakdown on one line */}
                {totalViolations > 0 ? (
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
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">
                    No issues found
                  </p>
                )}
              </div>

              <div className="px-6 py-4">
                <dt className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                  Posture
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-foreground">
                  {complianceLabel}
                </dd>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  overall compliance
                </p>
              </div>

              <div className="px-6 py-4">
                <dt className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                  Processed in
                </dt>
                <dd className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-foreground">
                  {processingSeconds}s
                </dd>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  check duration
                </p>
              </div>
            </dl>
          </CardContent>
        </Card>

        {/* Detailed violations — grouped by employee, see violations-table */}
        <div>
          <h2 className="mb-4 text-base font-medium tracking-tight">
            Detailed violations
          </h2>
          <ViolationsTable violations={violations} />
        </div>
      </div>
    </ResultsLayout>
  );
}

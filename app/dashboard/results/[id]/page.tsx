import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
  getComplianceCheck,
  getViolationsByCheck,
  getUser,
} from "@/lib/db/queries";
import { ViolationsTable } from "@/components/violations-table";
import { RiskScoreCard } from "@/components/risk-score-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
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

  // Calculate severity breakdown
  const severityBreakdown = {
    critical: violations.filter((v) => v.severity === "critical").length,
    high: violations.filter((v) => v.severity === "high").length,
    medium: violations.filter((v) => v.severity === "medium").length,
    low: violations.filter((v) => v.severity === "low").length,
  };

  // Compliance status wordmark — single ink
  const complianceLabel =
    check.compliance_score === null
      ? "Pending"
      : check.compliance_score > 50
        ? `${check.compliance_score}% compliant`
        : check.compliance_score > 0
          ? "At risk"
          : "High risk";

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
        </div>

        <ResultsLayout analysisId={params.id}>
          <div className="space-y-8 pr-6">
            {/* Header */}
            <div className="space-y-2 border-b border-border pb-6">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
                Compliance check
              </p>
              <h1 className="text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
                {check.file_name}
              </h1>
              <p className="font-mono text-xs text-muted-foreground">
                {checkDate}
              </p>
            </div>

            {/* Risk Score Card */}
            <RiskScoreCard riskScore={check.risk_score} />

            {/* Stats Cards */}
            <div className="grid gap-px overflow-hidden rounded-md border border-border bg-border md:grid-cols-2 lg:grid-cols-4">
              <Card className="rounded-none border-0 bg-card">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Total employees
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                    {check.total_employees}
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-none border-0 bg-card">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Violations found
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                    {check.violations_found}
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-none border-0 bg-card">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Compliance status
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                    {complianceLabel}
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-none border-0 bg-card">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Processing time
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                    {check.processing_time_seconds}s
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Violations Breakdown — single ink severity typography */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                  Violations by severity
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

            {/* Export Buttons */}
            <div className="flex justify-end gap-3">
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

            {/* Violations Table */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                  Detailed violations
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ViolationsTable violations={violations} />
              </CardContent>
            </Card>
          </div>
        </ResultsLayout>
      </div>
    </div>
  );
}
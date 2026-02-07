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
import { ArrowLeft, Download } from "lucide-react";
import Link from "next/link";
import { ExportPDFButton } from "@/components/export-pdf-button";
import { DownloadCorrectionsButton } from "@/components/download-corrections-button";
import { Badge } from "@/components/ui/badge";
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

  // Determine compliance score color
  const getScoreColor = (score: number) => {
    if (score >= 90) return "text-green-500";
    if (score >= 70) return "text-yellow-500";
    return "text-red-500";
  };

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

        <ResultsLayout analysisId={params.id}>
          <div className="space-y-6 pr-6">
            <Card className="p-6 border-purple-500/20">
              <div className="space-y-2">
                <h1 className="text-3xl font-bold">{check.file_name}</h1>
                <p className="text-muted-foreground">{checkDate}</p>
              </div>
            </Card>

            {/* Risk Score Card */}
            <RiskScoreCard riskScore={check.risk_score} />

            {/* Stats Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Total Employees
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {check.total_employees}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Violations Found
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-red-500">
                    {check.violations_found}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Compliance Status
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {check.compliance_score !== null ? (
                    <div
                      className={`text-2xl font-bold ${getScoreColor(
                        check.compliance_score,
                      )}`}
                    >
                      {check.compliance_score > 50
                        ? `${check.compliance_score}% Compliant`
                        : check.compliance_score > 0
                          ? "At-Risk Profile"
                          : "High Risk Profile"}
                    </div>
                  ) : (
                    <div className="text-2xl font-bold text-muted-foreground">
                      Pending
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">
                    Processing Time
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {check.processing_time_seconds}s
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Violations Breakdown */}
            <Card>
              <CardHeader>
                <CardTitle>Violations by Severity</CardTitle>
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
                <CardTitle>Detailed Violations</CardTitle>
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

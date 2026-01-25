"use client";

import type { ComplianceCheck, Violation, User } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ViolationsTable } from "@/components/violations-table";
import { RiskScoreCard } from "@/components/risk-score-card";
import { generateComplianceReport } from "@/lib/pdf-export";
import { Download } from "lucide-react";

interface ResultsClientProps {
  check: ComplianceCheck;
  violations: Violation[];
  user: User;
}

export function ResultsClient({ check, violations, user }: ResultsClientProps) {
  const handleExportPDF = () => {
    generateComplianceReport(check, violations, user);
  };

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
    <>
      {/* Risk Score Card - Prominent Display */}
      <RiskScoreCard riskScore={check.risk_score} />

      {/* Stats Cards Row */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Employees
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{check.total_employees}</div>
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
      <Card className="mb-6">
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
              <span className="font-semibold">{severityBreakdown.high}</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant="outline"
                className="text-yellow-500 border-yellow-500"
              >
                Medium
              </Badge>
              <span className="font-semibold">{severityBreakdown.medium}</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">Low</Badge>
              <span className="font-semibold">{severityBreakdown.low}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Export PDF Button */}
      <div className="mb-6 flex justify-end">
        <Button onClick={handleExportPDF} size="lg" className="gap-2">
          <Download className="h-4 w-4" />
          Export PDF Report
        </Button>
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
    </>
  );
}

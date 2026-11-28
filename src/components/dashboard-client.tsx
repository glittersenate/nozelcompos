"use client";

import { DashboardNav } from "@/app/_components/DashboardNav";
import { CSVUpload } from "@/components/csv-upload";
import {
  Card,
  CardContent,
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
import {
  FileText,
  AlertTriangle,
  TrendingUp,
  Shield,
} from "lucide-react";
import Link from "next/link";

interface UserStats {
  total_checks: number;
  total_violations: number;
  avg_compliance_score: number;
  avg_risk_score: number | null;
}

interface RecentCheckItem {
  id: string;
  batch_id: string | null;
  file_name: string;
  total_employees: number;
  compliance_score: number | null;
}

interface DashboardClientProps {
  userId: string;
  initialStats: UserStats;
  initialRecentChecks: RecentCheckItem[];
  clerkFirstName: string | null;
}

export function DashboardClient({
  userId,
  initialStats,
  initialRecentChecks,
  clerkFirstName,
}: DashboardClientProps) {
  return (
    <div className="min-h-screen bg-background">
      <DashboardNav />

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        {/* Page header */}
        <div className="mb-12 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Dashboard
            </p>
            <h1 className="text-balance text-3xl font-medium tracking-tight sm:text-4xl">
              {clerkFirstName ? `Welcome back, ${clerkFirstName}.` : "Welcome back."}
            </h1>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="mb-12 grid gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          <Card className="rounded-none border-0 bg-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                Total checks
              </CardTitle>
              <FileText className="h-3.5 w-3.5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                {initialStats.total_checks}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">All time</p>
            </CardContent>
          </Card>

          <Card className="rounded-none border-0 bg-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                Violations found
              </CardTitle>
              <AlertTriangle className="h-3.5 w-3.5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                {initialStats.total_violations}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Across all checks</p>
            </CardContent>
          </Card>

          <Card className="rounded-none border-0 bg-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                Avg compliance score
              </CardTitle>
              <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                {initialStats.avg_compliance_score.toFixed(1)}%
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Overall performance</p>
            </CardContent>
          </Card>

          <Card className="rounded-none border-0 bg-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                Avg risk score
              </CardTitle>
              <Shield className="h-3.5 w-3.5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="font-mono text-2xl font-medium tabular-nums text-foreground">
                {initialStats.avg_risk_score === null ? "—" : initialStats.avg_risk_score.toFixed(0)}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {initialStats.avg_risk_score === null
                  ? "No data yet"
                  : initialStats.avg_risk_score <= 30
                  ? "Low"
                  : initialStats.avg_risk_score <= 70
                  ? "Moderate"
                  : "High"}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Upload / Recent Checks */}
        <div className="grid gap-12 lg:grid-cols-2">
          {/* Left Column: manual CSV upload */}
          <div className="space-y-4">
            <h2 className="text-base font-medium tracking-tight">
              Run a compliance check
            </h2>
            <CSVUpload />
          </div>

          {/* Right Column: Recent Checks */}
          <div className="space-y-6">
            <div className="space-y-4">
              <h2 className="text-base font-medium tracking-tight">
                Recent checks
              </h2>
              <Card>
                <CardHeader>
                  <CardTitle className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
                    Check history
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {initialRecentChecks.length === 0 ? (
                    <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 p-6 text-center">
                      <FileText className="h-7 w-7 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        No checks yet.
                      </p>
                      <p className="max-w-xs text-xs text-muted-foreground">
                        Drop in a payroll CSV — we'll catch any PF, ESI, or
                        wage issues before your next pay run.
                      </p>
                    </div>
                  ) : (
                    <div className="max-h-[275px] overflow-y-auto custom-scrollbar px-6 pb-4">
                      <Table>
                        <TableHeader className="sticky top-0 bg-card z-10">
                          <TableRow>
                            <TableHead className="text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground bg-card">
                              File name
                            </TableHead>
                            <TableHead className="text-right text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground bg-card">
                              Employees
                            </TableHead>
                            <TableHead className="text-right text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground bg-card">
                              Score
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {initialRecentChecks.map((check) => (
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
                                      className="ml-2 text-[10px] font-normal uppercase tracking-[0.22em]"
                                    >
                                      Batch
                                    </Badge>
                                  )}
                                </Link>
                              </TableCell>
                              <TableCell className="text-right font-mono tabular-nums">
                                {check.total_employees}
                              </TableCell>
                              <TableCell className="text-right">
                                {check.compliance_score !== null ? (
                                  <span className="font-mono tabular-nums">
                                    {check.compliance_score.toFixed(0)}%
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">
                                    Pending
                                  </span>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

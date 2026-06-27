"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FileSpreadsheet,
  Loader2,
  Info,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { ComplianceCheck, Violation } from "@/types/database";
import type { CorrectionSummary } from "@/lib/correction-model";

// ─── Types ────────────────────────────────────────────────────────────────────

type PayrollSystem = "gusto" | "rippling" | "adp" | "quickbooks" | "workday" | "paychex" | "generic";

interface DownloadCorrectionsButtonProps {
  check: ComplianceCheck;
  violations: Violation[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const PAYROLL_SYSTEMS: { value: PayrollSystem; label: string }[] = [
  { value: "gusto", label: "Gusto" },
  { value: "rippling", label: "Rippling" },
  { value: "adp", label: "ADP" },
  { value: "quickbooks", label: "QuickBooks Payroll" },
  { value: "workday", label: "Workday" },
  { value: "paychex", label: "Paychex" },
  { value: "generic", label: "Generic / Other" },
];

function formatCorrectionAmount(amount: number): string {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (amount < 0) return `($${formatted})`;
  return `$${formatted}`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function DownloadCorrectionsButton({
  check,
  violations,
}: DownloadCorrectionsButtonProps) {
  const { toast } = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [selectedSystem, setSelectedSystem] = useState<PayrollSystem | null>(
    null,
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [summary, setSummary] = useState<CorrectionSummary | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);

  const hasViolations = violations.length > 0;

  // ── Fetch preview summary ───────────────────────────────────────────────

  async function handleOpenDialog() {
    setIsOpen(true);
    setSummary(null);
    setSelectedSystem(null);
    setIsLoadingSummary(true);

    try {
      const res = await fetch("/api/corrections/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysisId: check.id, preview: true }),
      });

      if (res.status === 401) {
        toast({
          title: "Session expired",
          description: "Please sign in again.",
          variant: "destructive",
        });
        setIsOpen(false);
        return;
      }

      if (res.status === 429) {
        toast({
          title: "Too many requests",
          description: "Please wait a moment and try again.",
          variant: "destructive",
        });
        setIsOpen(false);
        return;
      }

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Failed to load correction preview");
      }

      const data = await res.json();
      setSummary(data.summary);
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message ?? "Failed to load correction preview",
        variant: "destructive",
      });
      setIsOpen(false);
    } finally {
      setIsLoadingSummary(false);
    }
  }

  // ── Download CSV ────────────────────────────────────────────────────────

  async function handleDownload() {
    if (!selectedSystem) return;

    setIsGenerating(true);

    try {
      const res = await fetch("/api/corrections/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analysisId: check.id,
          payrollSystem: selectedSystem,
        }),
      });

      if (res.status === 401) {
        toast({
          title: "Session expired",
          description: "Please sign in again.",
          variant: "destructive",
        });
        return;
      }

      if (res.status === 429) {
        toast({
          title: "Too many requests",
          description: "Please wait a moment and try again.",
          variant: "destructive",
        });
        return;
      }

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Failed to generate correction file");
      }

      // Create download via browser File API
      const csvText = await res.text();
      const blob = new Blob([csvText], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const filename = `nozel-corrections-${selectedSystem}-${new Date().toISOString().split("T")[0]}.csv`;

      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Downloaded",
        description: "Correction file downloaded successfully.",
      });

      setIsOpen(false);
    } catch (err: any) {
      toast({
        title: "Download failed",
        description:
          err.message ?? "Failed to generate file. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────

  const bySeverity = summary?.by_severity;
  const totalCorrections = summary?.total_corrections ?? 0;

  return (
    <>
      <Button
        variant="outline"
        size="lg"
        className="gap-2"
        onClick={handleOpenDialog}
        disabled={!hasViolations}
        aria-label="Download payroll corrections"
        title={
          hasViolations
            ? "Download payroll corrections"
            : "No violations found – no corrections needed"
        }
      >
        <FileSpreadsheet className="h-4 w-4" />
        Download Corrections
      </Button>

      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!isGenerating) setIsOpen(open);
        }}
      >
        <DialogContent className="sm:max-w-2xl bg-background">
          {/* ── Loading state ────────────────────────────────────── */}
          {isLoadingSummary && (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Analyzing violations…
              </p>
            </div>
          )}

          {/* ── Preview state ────────────────────────────────────── */}
          {!isLoadingSummary && summary && (
            <>
              <DialogHeader>
                <DialogTitle>Download Payroll Corrections</DialogTitle>
                <DialogDescription>
                  Select your payroll system and download a correction-ready
                  CSV file.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-6">
                {/* ── Summary card — mirrors the on-screen "At a glance"
                    pattern. Three KPI cells in a divided grid, plus a
                    severity row that spans the full width. Reads as a
                    structured record instead of three floating tiles. */}
                <Card>
                  <CardHeader className="border-b border-border">
                    <CardTitle className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                      Correction summary
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    {/* KPI grid — 1 col on mobile (stacks), 3 cols on
                        sm+. Dividers match the results page rhythm. */}
                    <dl className="grid grid-cols-1 divide-y divide-border border-0 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                      <div className="px-5 py-4">
                        <dt className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                          Corrections
                        </dt>
                        <dd className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-foreground">
                          {summary.total_corrections}
                        </dd>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          across {summary.total_corrections} rows
                        </p>
                      </div>

                      <div className="px-5 py-4">
                        <dt className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                          Employees
                        </dt>
                        <dd className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-foreground">
                          {summary.total_employees}
                        </dd>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          affected
                        </p>
                      </div>

                      <div className="px-5 py-4">
                        <dt className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                          Total adjustment
                        </dt>
                        <dd className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-foreground">
                          {formatCorrectionAmount(
                            summary.total_adjustment_amount,
                          )}
                        </dd>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          gross adjustment
                        </p>
                      </div>
                    </dl>

                    {/* Severity row — sits inside the same card with a
                        top hairline. Inline dot · count · label per
                        severity, same colors as the on-screen page. */}
                    {bySeverity && totalCorrections > 0 && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border px-5 py-3 text-xs text-muted-foreground">
                        <span className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                          By severity
                        </span>
                        {bySeverity.critical > 0 && (
                          <span className="flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-foreground" />
                            <span className="font-mono tabular-nums text-foreground">
                              {bySeverity.critical}
                            </span>
                            <span>critical</span>
                          </span>
                        )}
                        {bySeverity.high > 0 && (
                          <span className="flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-foreground/60" />
                            <span className="font-mono tabular-nums text-foreground">
                              {bySeverity.high}
                            </span>
                            <span>high</span>
                          </span>
                        )}
                        {bySeverity.medium > 0 && (
                          <span className="flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-foreground/35" />
                            <span className="font-mono tabular-nums text-foreground">
                              {bySeverity.medium}
                            </span>
                            <span>medium</span>
                          </span>
                        )}
                        {bySeverity.low > 0 && (
                          <span className="flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-foreground/20" />
                            <span className="font-mono tabular-nums text-foreground">
                              {bySeverity.low}
                            </span>
                            <span>low</span>
                          </span>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* ── Payroll system selector — demoted to inline
                    label + dropdown, no big bold heading. */}
                <div className="space-y-2">
                  <label
                    htmlFor="payroll-system"
                    className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground"
                  >
                    Payroll system
                  </label>
                  <Select
                    value={selectedSystem ?? undefined}
                    onValueChange={(v) =>
                      setSelectedSystem(v as PayrollSystem)
                    }
                  >
                    <SelectTrigger id="payroll-system" className="h-10">
                      <SelectValue placeholder="Choose payroll system…" />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYROLL_SYSTEMS.map((sys) => (
                        <SelectItem key={sys.value} value={sys.value}>
                          {sys.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* ── Disclaimer — quiet inline note, no card chrome.
                    `Info` reads as informational, not as an error. */}
                <div className="flex items-start gap-2 text-xs text-muted-foreground">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <p>
                    <span className="font-medium text-foreground">
                      Review before upload
                    </span>{" "}
                    — These are suggested corrections. Review all changes
                    before uploading to your payroll system.
                  </p>
                </div>
              </div>

              {/* ── Footer — hairline separator above the action
                  buttons. `-mx-6 px-6` extends the border to the
                  dialog's full width to match the Card-header edge
                  treatment used elsewhere. */}
              <DialogFooter className="-mx-6 mt-2 border-t border-border px-6 pt-4 sm:gap-2">
                <Button
                  variant="outline"
                  onClick={() => setIsOpen(false)}
                  disabled={isGenerating}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleDownload}
                  disabled={!selectedSystem || isGenerating}
                  className="gap-2"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating…
                    </>
                  ) : (
                    <>
                      <FileSpreadsheet className="h-4 w-4" />
                      Download CSV
                    </>
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
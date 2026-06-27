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
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  FileSpreadsheet,
  AlertCircle,
  Loader2,
  Users,
  DollarSign,
  Layers,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Violation } from "@/types/database";
import type { CorrectionSummary } from "@/lib/correction-model";

// ─── Types ────────────────────────────────────────────────────────────────────

type PayrollSystem = "gusto" | "rippling" | "adp" | "quickbooks" | "workday" | "paychex" | "generic";

interface DownloadBatchCorrectionsButtonProps {
  batchId: string;
  totalFiles: number;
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

export function DownloadBatchCorrectionsButton({
  batchId,
  totalFiles,
  violations,
}: DownloadBatchCorrectionsButtonProps) {
  const { toast } = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [selectedSystem, setSelectedSystem] = useState<PayrollSystem | null>(
    null,
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [summary, setSummary] = useState<CorrectionSummary | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [downloadMode, setDownloadMode] = useState<"consolidated" | "separate">(
    "consolidated",
  );

  const hasViolations = violations.length > 0;

  // ── Fetch preview summary ───────────────────────────────────────────────

  async function handleOpenDialog() {
    setIsOpen(true);
    setSummary(null);
    setSelectedSystem(null);
    setDownloadMode("consolidated");
    setIsLoadingSummary(true);

    try {
      const res = await fetch("/api/corrections/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchId, preview: true }),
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
          batchId,
          payrollSystem: selectedSystem,
          mode: downloadMode,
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

      // Create download — ZIP for separate, CSV for consolidated
      const isZip = downloadMode === "separate";
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const ext = isZip ? "zip" : "csv";
      const filename = `nozel-corrections-batch-${selectedSystem}-${new Date().toISOString().split("T")[0]}.${ext}`;

      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Downloaded",
        description: "Batch correction file downloaded successfully.",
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

  return (
    <>
      <Button
        variant="outline"
        size="lg"
        className="gap-2"
        onClick={handleOpenDialog}
        disabled={!hasViolations}
        aria-label="Download batch payroll corrections"
        title={
          hasViolations
            ? "Download batch payroll corrections"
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
        <DialogContent className="sm:max-w-lg">
          {/* ── Loading state ────────────────────────────────────── */}
          {isLoadingSummary && (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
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
                <DialogTitle>Download Batch Payroll Corrections</DialogTitle>
                <DialogDescription>
                  Generate a consolidated correction file for all {totalFiles}{" "}
                  files in this batch
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                {/* Summary sentence */}
                <p className="text-sm text-muted-foreground">
                  {summary.total_corrections} corrections across{" "}
                  {summary.total_employees} employees, total adjustment:{" "}
                  {formatCorrectionAmount(summary.total_adjustment_amount)}
                </p>

                {/* Summary cards */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {/* Corrections */}
                  <Card>
                    <CardContent className="flex flex-col items-center p-4 gap-1">
                      <FileSpreadsheet className="h-5 w-5 text-muted-foreground" />
                      <span className="font-mono text-2xl font-medium tabular-nums text-foreground">
                        {summary.total_corrections}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Corrections
                      </span>
                    </CardContent>
                  </Card>

                  {/* Employees */}
                  <Card>
                    <CardContent className="flex flex-col items-center p-4 gap-1">
                      <Users className="h-5 w-5 text-muted-foreground" />
                      <span className="font-mono text-2xl font-medium tabular-nums text-foreground">
                        {summary.total_employees}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Employees
                      </span>
                    </CardContent>
                  </Card>

                  {/* Total adjustment */}
                  <Card>
                    <CardContent className="flex flex-col items-center p-4 gap-1">
                      <DollarSign className="h-5 w-5 text-muted-foreground" />
                      <span className="font-mono text-2xl font-medium tabular-nums text-foreground">
                        {formatCorrectionAmount(
                          summary.total_adjustment_amount,
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Total adjustment
                      </span>
                    </CardContent>
                  </Card>
                </div>

                {/* Severity breakdown */}
                <div className="space-y-1.5">
                  <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Corrections by severity
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {summary.by_severity.critical > 0 && (
                      <Badge variant="outline" className="font-normal">
                        Critical: {summary.by_severity.critical}
                      </Badge>
                    )}
                    {summary.by_severity.high > 0 && (
                      <Badge variant="outline" className="font-normal">
                        High: {summary.by_severity.high}
                      </Badge>
                    )}
                    {summary.by_severity.medium > 0 && (
                      <Badge variant="outline" className="font-normal">
                        Medium: {summary.by_severity.medium}
                      </Badge>
                    )}
                    {summary.by_severity.low > 0 && (
                      <Badge variant="outline" className="font-normal">
                        Low: {summary.by_severity.low}
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Payroll system selector */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="batch-payroll-system"
                    className="text-sm font-medium"
                  >
                    Select Your Payroll System
                  </label>
                  <Select
                    value={selectedSystem ?? undefined}
                    onValueChange={(v) => setSelectedSystem(v as PayrollSystem)}
                  >
                    <SelectTrigger id="batch-payroll-system">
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

                {/* Download mode selector */}
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Download Mode</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDownloadMode("consolidated")}
                      className={`flex items-center gap-2 rounded-md border p-3 text-left text-sm transition-colors ${
                        downloadMode === "consolidated"
                          ? "border-foreground bg-accent"
                          : "border-border hover:bg-accent"
                      }`}
                    >
                      <FileSpreadsheet className="h-4 w-4 shrink-0" />
                      <div>
                        <p className="font-medium">Consolidated</p>
                        <p className="text-xs text-muted-foreground">
                          Single CSV file
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDownloadMode("separate")}
                      className={`flex items-center gap-2 rounded-md border p-3 text-left text-sm transition-colors ${
                        downloadMode === "separate"
                          ? "border-foreground bg-accent"
                          : "border-border hover:bg-accent"
                      }`}
                    >
                      <Layers className="h-4 w-4 shrink-0" />
                      <div>
                        <p className="font-medium">Per File</p>
                        <p className="text-xs text-muted-foreground">
                          ZIP with one CSV each
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Disclaimer */}
                <Card className="border-border bg-card">
                  <CardContent className="flex items-start gap-2 p-3">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <p className="text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">
                        Review before upload
                      </span>{" "}
                      — These are suggested corrections. Please review all
                      changes before uploading to your payroll system.
                    </p>
                  </CardContent>
                </Card>
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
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
                      {downloadMode === "separate"
                        ? "Download ZIP"
                        : "Download CSV"}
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

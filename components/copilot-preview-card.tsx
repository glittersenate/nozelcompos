"use client";

import { memo } from "react";
import dynamic from "next/dynamic";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FileSpreadsheet, Users, DollarSign, Loader2 } from "lucide-react";
import type { CorrectionPreview } from "@/lib/copilot/correction-workflow";

const CopilotPreviewBreakdown = dynamic(
  () =>
    import("@/components/copilot-preview-breakdown").then(
      (mod) => mod.CopilotPreviewBreakdown,
    ),
  {
    loading: () => (
      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-6 w-24" />
        </div>
      </div>
    ),
  },
);

export type PayrollSystem =
  | "gusto"
  | "adp"
  | "quickbooks"
  | "workday"
  | "paychex"
  | "generic";

const PAYROLL_SYSTEMS: { value: PayrollSystem; label: string }[] = [
  { value: "gusto", label: "Gusto" },
  { value: "adp", label: "ADP" },
  { value: "quickbooks", label: "QuickBooks Payroll" },
  { value: "workday", label: "Workday" },
  { value: "paychex", label: "Paychex" },
  { value: "generic", label: "Generic / Other" },
];

interface CopilotPreviewCardProps {
  preview: CorrectionPreview;
  actionId: string;
  loading: boolean;
  payrollSystem: PayrollSystem;
  onPayrollSystemChange: (system: PayrollSystem) => void;
  onGenerateCSV: (actionId: string) => void;
  onGenerateBoth: (actionId: string) => void;
}

function formatCurrency(amount: number): string {
  return amount.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatLabel(label: string): string {
  return label
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export const CopilotPreviewCard = memo(function CopilotPreviewCard({
  preview,
  actionId,
  loading,
  payrollSystem,
  onPayrollSystemChange,
  onGenerateCSV,
  onGenerateBoth,
}: CopilotPreviewCardProps) {
  return (
    <Card className="p-4">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Correction preview
            </p>
            <h4 className="text-sm font-medium text-foreground">
              {preview.state} {formatLabel(preview.violationType)} violations
            </h4>
          </div>
          <div className="rounded-md border border-border bg-card p-2">
            <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-border bg-card p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <FileSpreadsheet className="h-3 w-3" />
              Violations
            </div>
            <div className="font-mono text-lg font-medium tabular-nums text-foreground">
              {preview.violationCount}
            </div>
          </div>
          <div className="rounded-md border border-border bg-card p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Users className="h-3 w-3" />
              Employees
            </div>
            <div className="font-mono text-lg font-medium tabular-nums text-foreground">
              {preview.employeeCount}
            </div>
          </div>
          <div className="rounded-md border border-border bg-card p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <DollarSign className="h-3 w-3" />
              Total adjustment
            </div>
            <div className="font-mono text-lg font-medium tabular-nums text-foreground">
              {formatCurrency(preview.totalAdjustment)}
            </div>
          </div>
        </div>

        <CopilotPreviewBreakdown breakdown={preview.breakdown || {}} />

        <div className="space-y-2">
          <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Payroll system
          </p>
          <Select
            value={payrollSystem}
            onValueChange={(value) =>
              onPayrollSystemChange(value as PayrollSystem)
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Select payroll system" />
            </SelectTrigger>
            <SelectContent>
              {PAYROLL_SYSTEMS.map((system) => (
                <SelectItem key={system.value} value={system.value}>
                  {system.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={() => onGenerateCSV(actionId)}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating…
              </span>
            ) : (
              "CSV only"
            )}
          </Button>
          <Button
            type="button"
            disabled={loading}
            onClick={() => onGenerateBoth(actionId)}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating…
              </span>
            ) : (
              "Generate both"
            )}
          </Button>
        </div>
      </div>
    </Card>
  );
});
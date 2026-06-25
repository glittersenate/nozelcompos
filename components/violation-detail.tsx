"use client";

import type { Violation } from "@/types/database";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getSeverityColor,
  getSeverityIcon,
  getSeverityLabel,
  getSeverityTextColor,
} from "@/lib/severity-utils";
import {
  Copy,
  ArrowRight,
} from "lucide-react";
import { CitationLink } from "@/components/citation-link";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";

interface ViolationDetailProps {
  violation: Violation | null;
  open: boolean;
  onClose: () => void;
}

/**
 * Helper function to detect if a fix contains multiple steps
 */
function isMultiStepFix(fix: string): boolean {
  return (
    fix.includes("\n") ||
    fix.includes("•") ||
    fix.includes("-") ||
    fix.includes("*")
  );
}

export function ViolationDetail({
  violation,
  open,
  onClose,
}: ViolationDetailProps) {
  const { toast } = useToast();

  if (!violation) return null;

  const SeverityIcon = getSeverityIcon(violation.severity);

  const handleCopyCitation = () => {
    if (violation.law_citation) {
      navigator.clipboard.writeText(violation.law_citation);
      toast({
        title: "Citation copied!",
        description: "Ready to share with your team",
      });
    }
  };

  const handleCopyFix = () => {
    if (violation.suggested_fix) {
      navigator.clipboard.writeText(violation.suggested_fix);
      toast({
        title: "Fix instructions copied!",
        description: "Ready to share with your payroll team",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <TooltipProvider>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <DialogTitle className="text-2xl">
                  {violation.employee_name}
                </DialogTitle>
                <DialogDescription className="mt-2">
                  {violation.violation_type.replace(/_/g, " ")}
                </DialogDescription>
              </div>
              <div className="flex items-center gap-2">
                <SeverityIcon
                  className={`h-5 w-5 ${getSeverityTextColor(
                    violation.severity,
                  )}`}
                />
                <Badge variant={getSeverityColor(violation.severity)}>
                  {getSeverityLabel(violation.severity)}
                </Badge>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-6">
            {/* Violation Details */}
            <div>
              <h3 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-3">
                Violation details
              </h3>
              <p className="text-sm text-foreground">
                {violation.description}
              </p>
            </div>

            {/* Legal Citation */}
            {violation.law_citation && (
              <div>
                <h3 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-3">
                  Legal citation
                </h3>
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-muted p-3 rounded">
                    <CitationLink citation={violation.law_citation} />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopyCitation}
                    title="Copy citation"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* Penalty Estimate */}
            {violation.penalty_estimate && (
              <div>
                <h3 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-3">
                  Penalty estimate
                </h3>
                <div className="border border-border p-3 rounded bg-card">
                  <p className="text-sm text-foreground">
                    {violation.penalty_estimate}
                  </p>
                </div>
              </div>
            )}

            {/* Current vs Required Values */}
            {(violation.current_value || violation.required_value) && (
              <div>
                <h3 className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-3">
                  Current vs required
                </h3>
                <div className="grid grid-cols-[1fr_auto_1fr] gap-4 items-center">
                  <div>
                    <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                      Current
                    </p>
                    <p className="text-sm border border-border p-3 rounded font-mono text-foreground bg-card">
                      {violation.current_value || "N/A"}
                    </p>
                  </div>
                  <div className="flex justify-center py-8">
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground mb-2">
                      Required
                    </p>
                    <p className="text-sm border border-border p-3 rounded font-mono text-foreground bg-card">
                      {violation.required_value || "N/A"}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Suggested Fix */}
            {violation.suggested_fix && (
              <div>
                <div className="flex items-center justify-between gap-4 mb-3">
                  <h3 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Suggested fix
                  </h3>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopyFix}
                    title="Copy fix instructions"
                  >
                    <Copy className="mr-2 h-4 w-4" />
                    Copy fix instructions
                  </Button>
                </div>
                <div className="border border-border p-4 rounded bg-card space-y-3">
                  {isMultiStepFix(violation.suggested_fix) ? (
                    <ol className="text-sm text-foreground space-y-2 list-decimal list-inside">
                      {violation.suggested_fix.split("\n").map((line, idx) => {
                        const cleanedLine = line
                          .replace(/^\s*(\d+\.|[•\-\*])\s*/, "")
                          .trim();
                        if (!cleanedLine) return null;
                        return (
                          <li key={idx} className="ml-2">
                            {cleanedLine}
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <p className="text-sm text-foreground whitespace-pre-wrap">
                      {violation.suggested_fix}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <DialogClose asChild>
              <Button variant="outline">Close</Button>
            </DialogClose>
          </div>
        </DialogContent>
      </TooltipProvider>
    </Dialog>
  );
}

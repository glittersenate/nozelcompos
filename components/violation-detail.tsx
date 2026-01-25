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
  getSeverityBgColor,
} from "@/lib/severity-utils";
import {
  Copy,
  ExternalLink,
  ArrowRight,
  CheckCircle,
  XCircle,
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
              <h3 className="font-semibold mb-3 text-primary">
                Violation Details
              </h3>
              <p className="text-sm text-muted-foreground">
                {violation.description}
              </p>
            </div>

            {/* Legal Citation */}
            {violation.law_citation && (
              <div>
                <h3 className="font-semibold mb-3 text-primary">
                  Legal Citation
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
                <h3 className="font-semibold mb-3 text-primary">
                  Penalty Estimate
                </h3>
                <div
                  className={`p-3 rounded ${getSeverityBgColor(
                    violation.severity,
                  )}`}
                >
                  <p className="text-sm">{violation.penalty_estimate}</p>
                </div>
              </div>
            )}

            {/* Current vs Required Values */}
            {(violation.current_value || violation.required_value) && (
              <div>
                <h3 className="font-semibold mb-3 text-primary">
                  Current vs Required
                </h3>
                <div className="grid grid-cols-[1fr_auto_1fr] gap-4 items-center">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <XCircle className="h-4 w-4 text-red-500" />
                      <p className="text-xs text-red-600 dark:text-red-400 uppercase font-semibold">
                        Current
                      </p>
                    </div>
                    <p className="text-sm bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 p-3 rounded font-mono">
                      {violation.current_value || "N/A"}
                    </p>
                  </div>
                  <div className="flex justify-center py-8">
                    <ArrowRight className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      <p className="text-xs text-green-600 dark:text-green-400 uppercase font-semibold">
                        Required
                      </p>
                    </div>
                    <p className="text-sm bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 p-3 rounded font-mono">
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
                  <h3 className="font-semibold text-primary">Suggested Fix</h3>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopyFix}
                    title="Copy fix instructions"
                    className="text-green-600 dark:text-green-400 border-green-200 dark:border-green-800 hover:bg-green-50 dark:hover:bg-green-950/30"
                  >
                    <Copy className="h-4 w-4 mr-2" />
                    Copy Fix Instructions
                  </Button>
                </div>
                <div className="bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 p-4 rounded space-y-3">
                  {isMultiStepFix(violation.suggested_fix) ? (
                    <ol className="text-sm text-green-800 dark:text-green-200 space-y-2 list-decimal list-inside">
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
                    <p className="text-sm text-green-800 dark:text-green-200 whitespace-pre-wrap">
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

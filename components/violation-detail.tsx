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
import { Copy, ExternalLink } from "lucide-react";
import { CitationLink } from "@/components/citation-link";
import { TooltipProvider } from "@/components/ui/tooltip";

interface ViolationDetailProps {
  violation: Violation | null;
  open: boolean;
  onClose: () => void;
}

export function ViolationDetail({
  violation,
  open,
  onClose,
}: ViolationDetailProps) {
  if (!violation) return null;

  const SeverityIcon = getSeverityIcon(violation.severity);

  const handleCopyCitation = () => {
    if (violation.law_citation) {
      navigator.clipboard.writeText(violation.law_citation);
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
                    violation.severity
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
                    violation.severity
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
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase mb-1">
                      Current
                    </p>
                    <p className="text-sm bg-muted p-3 rounded">
                      {violation.current_value || "N/A"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase mb-1">
                      Required
                    </p>
                    <p className="text-sm bg-muted p-3 rounded">
                      {violation.required_value || "N/A"}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Suggested Fix */}
            {violation.suggested_fix && (
              <div>
                <h3 className="font-semibold mb-3 text-primary">
                  Suggested Fix
                </h3>
                <div className="bg-muted p-4 rounded space-y-2">
                  <p className="text-sm whitespace-pre-wrap">
                    {violation.suggested_fix}
                  </p>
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

"use client";

import type { Violation } from "@/types/database";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CitationLink } from "@/components/citation-link";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  getSeverityColor,
  getSeverityIcon,
  getSeverityLabel,
  getSeverityTextColor,
  hasWageRateViolations,
} from "@/lib/severity-utils";
import { Info, ChevronDown, ChevronUp, CheckCircle2 } from "lucide-react";
import { useState, Fragment } from "react";

interface ViolationsTableProps {
  violations: Violation[];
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

/**
 * Helper function to get preview of multi-step fix (first line or first 80 chars)
 */
function getFixPreview(fix: string): string {
  const lines = fix.split("\n");
  return lines[0]?.length > 80
    ? lines[0].substring(0, 80) + "..."
    : lines[0] || fix.substring(0, 80);
}

export function ViolationsTable({ violations }: ViolationsTableProps) {
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const toggleRow = (id: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedRows(newExpanded);
  };
  if (violations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <p className="text-muted-foreground text-lg">
          No violations found. Payroll is compliant!
        </p>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee Name</TableHead>
              <TableHead>Violation Type</TableHead>
              <TableHead>Severity</TableHead>
              <TableHead>Description & Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {violations.map((violation) => {
              const SeverityIcon = getSeverityIcon(violation.severity);
              const hasMultiStep =
                violation.suggested_fix &&
                isMultiStepFix(violation.suggested_fix);
              const isExpanded = expandedRows.has(violation.id);

              return (
                <Fragment key={violation.id}>
                  <TableRow>
                    <TableCell className="font-medium">
                      {violation.employee_name}
                    </TableCell>
                    <TableCell className="capitalize">
                      {violation.violation_type.replace(/_/g, " ")}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <SeverityIcon
                          className={`h-4 w-4 ${getSeverityTextColor(
                            violation.severity,
                          )}`}
                        />
                        <Badge variant={getSeverityColor(violation.severity)}>
                          {getSeverityLabel(violation.severity)}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-2">
                        <p>{violation.description}</p>
                        {violation.law_citation && (
                          <p className="text-xs text-muted-foreground">
                            <strong>📋 Citation:</strong>{" "}
                            <CitationLink citation={violation.law_citation} />
                          </p>
                        )}
                        {violation.penalty_estimate && (
                          <p className="text-xs text-red-600 dark:text-red-400">
                            <strong>⚠️ Penalty:</strong>{" "}
                            {violation.penalty_estimate}
                          </p>
                        )}
                        {violation.suggested_fix && (
                          <div className="bg-green-50 dark:bg-green-950/30 p-2 rounded border border-green-200 dark:border-green-800">
                            <div className="flex items-start gap-2">
                              <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                              <div className="flex-1">
                                <p className="text-xs text-green-700 dark:text-green-300 font-semibold">
                                  {hasMultiStep
                                    ? getFixPreview(violation.suggested_fix)
                                    : violation.suggested_fix}
                                </p>
                                {hasMultiStep && (
                                  <button
                                    onClick={() => toggleRow(violation.id)}
                                    className="text-xs text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 font-medium mt-1 flex items-center gap-1"
                                    aria-label={
                                      isExpanded
                                        ? "Collapse fix steps"
                                        : "Expand fix steps"
                                    }
                                  >
                                    {isExpanded ? (
                                      <>
                                        <ChevronUp className="h-3 w-3" />
                                        Hide Steps
                                      </>
                                    ) : (
                                      <>
                                        <ChevronDown className="h-3 w-3" />
                                        View Steps
                                      </>
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                  {hasMultiStep && isExpanded && (
                    <TableRow className="bg-green-50 dark:bg-green-950/20">
                      <TableCell colSpan={4} className="p-4">
                        <div className="pl-4 space-y-3">
                          <h4 className="font-semibold text-green-900 dark:text-green-100">
                            Fix Instructions
                          </h4>
                          <div className="text-sm text-green-800 dark:text-green-200 space-y-2">
                            {(violation.suggested_fix || "")
                              .split("\n")
                              .map((line, idx) => {
                                // Remove bullet points and numbering for cleaner display
                                const cleanedLine = line
                                  .replace(/^\s*(\d+\.|[•\-\*])\s*/, "")
                                  .trim();
                                const hasNumber = /^\d+\./.test(line.trim());

                                if (!cleanedLine) return null;

                                return (
                                  <div key={idx} className="flex gap-3">
                                    {hasNumber && (
                                      <span className="font-semibold text-green-600 dark:text-green-400 flex-shrink-0 min-w-[24px]">
                                        {line.trim().match(/^\d+/)?.[0]}.
                                      </span>
                                    )}
                                    <p>{cleanedLine}</p>
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {hasWageRateViolations(violations) && (
        <div className="mt-4 flex gap-2 rounded-md border border-border bg-muted/50 p-3">
          <Info className="h-4 w-4 flex-shrink-0 text-muted-foreground mt-0.5" />
          <p className="text-xs text-muted-foreground italic">
            Rates based on latest publicly available ordinances. Verify locally.
          </p>
        </div>
      )}
    </TooltipProvider>
  );
}

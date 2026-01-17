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
import { Info } from "lucide-react";

interface ViolationsTableProps {
  violations: Violation[];
}

export function ViolationsTable({ violations }: ViolationsTableProps) {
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
            <TableRow className="hover:bg-transparent">
              <TableHead>Employee Name</TableHead>
              <TableHead>Violation Type</TableHead>
              <TableHead>Severity</TableHead>
              <TableHead>Description & Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {violations.map((violation) => {
              const SeverityIcon = getSeverityIcon(violation.severity);
              return (
                <TableRow
                  key={violation.id}
                  className="hover:bg-muted/50 transition-colors"
                >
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
                        <p className="text-xs text-green-600 dark:text-green-400">
                          <strong>✅ Fix:</strong> {violation.suggested_fix}
                        </p>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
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

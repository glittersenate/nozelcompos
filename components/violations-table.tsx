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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { CitationLink } from "@/components/citation-link";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  getSeverityColor,
  getSeverityIcon,
  getSeverityLabel,
  getSeverityTextColor,
  hasWageRateViolations,
} from "@/lib/severity-utils";
import {
  Info,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Search,
  X,
} from "lucide-react";
import {
  useState,
  useMemo,
  useCallback,
  useEffect,
  useRef,
  Fragment,
} from "react";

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
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [showUnresolved, setShowUnresolved] = useState(false);
  const [selectedRowIndex, setSelectedRowIndex] = useState<number>(-1);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);

  // Debounce search input (300ms)
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    debounceTimerRef.current = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [searchQuery]);

  const toggleRow = useCallback((id: string) => {
    setExpandedRows((prev) => {
      const newExpanded = new Set(prev);
      if (newExpanded.has(id)) {
        newExpanded.delete(id);
      } else {
        newExpanded.add(id);
      }
      return newExpanded;
    });
  }, []);

  const filteredViolations = useMemo(() => {
    let result = violations;

    // Apply search filter
    if (debouncedSearch) {
      const query = debouncedSearch.toLowerCase();
      result = result.filter(
        (v) =>
          v.employee_name?.toLowerCase().includes(query) ||
          v.violation_type?.replace(/_/g, " ").toLowerCase().includes(query),
      );
    }

    // Apply severity filter
    if (severityFilter !== "all") {
      result = result.filter(
        (v) => v.severity?.toLowerCase() === severityFilter.toLowerCase(),
      );
    }

    // Apply unresolved filter
    if (showUnresolved) {
      result = result.filter((v) => !v.resolved);
    }

    return result;
  }, [violations, debouncedSearch, severityFilter, showUnresolved]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (debouncedSearch) count++;
    if (severityFilter !== "all") count++;
    if (showUnresolved) count++;
    return count;
  }, [debouncedSearch, severityFilter, showUnresolved]);

  const clearFilters = useCallback(() => {
    setSearchQuery("");
    setDebouncedSearch("");
    setSeverityFilter("all");
    setShowUnresolved(false);
    setSelectedRowIndex(-1);
  }, []);

  // Reset selected row when filtered results change
  useEffect(() => {
    setSelectedRowIndex(-1);
  }, [debouncedSearch, severityFilter, showUnresolved]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K / Cmd+K: focus search input
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      // Esc: clear filters (if search is focused, blur it first)
      if (e.key === "Escape") {
        if (document.activeElement === searchInputRef.current) {
          searchInputRef.current?.blur();
        }
        if (activeFilterCount > 0) {
          clearFilters();
        }
        setSelectedRowIndex(-1);
        return;
      }

      // Arrow keys & Enter only when search is NOT focused
      if (document.activeElement === searchInputRef.current) return;

      const rowCount = filteredViolations.length;
      if (rowCount === 0) return;

      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        setSelectedRowIndex((prev) => Math.min(prev + 1, rowCount - 1));
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        setSelectedRowIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === "Enter" && selectedRowIndex >= 0) {
        e.preventDefault();
        const violation = filteredViolations[selectedRowIndex];
        if (
          violation?.suggested_fix &&
          isMultiStepFix(violation.suggested_fix)
        ) {
          toggleRow(violation.id);
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [
    activeFilterCount,
    clearFilters,
    filteredViolations,
    selectedRowIndex,
    toggleRow,
  ]);

  // Scroll selected row into view
  useEffect(() => {
    if (selectedRowIndex < 0) return;
    const rows = tableContainerRef.current?.querySelectorAll(
      "tbody tr[data-violation-row]",
    );
    rows?.[selectedRowIndex]?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [selectedRowIndex]);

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
      {/* Filter Controls */}
      <div className="space-y-4 mb-6">
        <div className="flex flex-col gap-4">
          {/* Search Input - full width row */}
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              placeholder="Search by employee name or violation (Ctrl+K)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-11 text-sm"
              aria-label="Search violations by employee name or violation type"
            />
          </div>

          {/* Filters row */}
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
            {/* Severity Filter */}
            <div className="w-full sm:w-52">
              <Select value={severityFilter} onValueChange={setSeverityFilter}>
                <SelectTrigger aria-label="Filter by severity" className="h-10">
                  <SelectValue placeholder="All Severities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Severities</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Show Only Unresolved Toggle */}
            <div className="flex items-center gap-2.5 h-10">
              <Switch
                id="show-unresolved"
                checked={showUnresolved}
                onCheckedChange={setShowUnresolved}
                aria-label="Show only unresolved violations"
              />
              <Label
                htmlFor="show-unresolved"
                className="text-sm whitespace-nowrap cursor-pointer"
              >
                Show only unresolved
              </Label>
            </div>

            {/* Spacer */}
            <div className="flex-1" />

            {/* Clear Filters + Badge */}
            {activeFilterCount > 0 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={clearFilters}
                  className="flex items-center gap-1"
                >
                  <X className="h-3 w-3" />
                  Clear Filters
                </Button>
                <Badge variant="secondary">{activeFilterCount} active</Badge>
              </div>
            )}
          </div>
        </div>

        {/* Results count */}
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Showing {filteredViolations.length} of {violations.length} violation
          {violations.length !== 1 ? "s" : ""}
        </p>
      </div>

      {/* Empty filtered state */}
      {filteredViolations.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12">
          <p className="text-muted-foreground text-lg">
            No violations match your filters. Try adjusting your search
            criteria.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={clearFilters}
            className="mt-4"
          >
            Clear Filters
          </Button>
        </div>
      ) : (
        <div
          ref={tableContainerRef}
          className="overflow-x-auto rounded-lg border border-border"
        >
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
              {filteredViolations.map((violation) => {
                const SeverityIcon = getSeverityIcon(violation.severity);
                const hasMultiStep =
                  violation.suggested_fix &&
                  isMultiStepFix(violation.suggested_fix);
                const isExpanded = expandedRows.has(violation.id);

                const isSelected =
                  filteredViolations.indexOf(violation) === selectedRowIndex;

                return (
                  <Fragment key={violation.id}>
                    <TableRow
                      data-violation-row
                      className={
                        isSelected
                          ? "ring-2 ring-inset ring-purple-500/50 bg-accent/50"
                          : ""
                      }
                      onClick={() =>
                        setSelectedRowIndex(
                          filteredViolations.indexOf(violation),
                        )
                      }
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
      )}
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

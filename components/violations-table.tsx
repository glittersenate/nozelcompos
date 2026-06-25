"use client";

import type { Violation, ViolationSeverity } from "@/types/database";
import { Card, CardContent } from "@/components/ui/card";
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
import { Badge } from "@/components/ui/badge";
import { CitationLink } from "@/components/citation-link";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  ChevronDown,
  ChevronUp,
  Search,
  X,
  Users,
  Rows3,
  CheckCircle2,
} from "lucide-react";
import { useState, useMemo, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface ViolationsTableProps {
  violations: Violation[];
}

interface EmployeeGroup {
  employee_name: string;
  violations: Violation[];
  // Pre-computed per-employee severity counts so the collapsed card can
  // render its severity dots in O(1)
  severityCounts: Record<ViolationSeverity, number>;
  // Worst severity in this group — drives the "needs attention" chip
  topSeverity: ViolationSeverity;
}

const SEVERITY_RANK: Record<ViolationSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const SEVERITY_LABEL: Record<ViolationSeverity, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

// Single-ink severity palette — dots scale in opacity, not hue. Matches
// the V2 "traffic light" rendering in the At-a-glance card.
const SEVERITY_DOT: Record<ViolationSeverity, string> = {
  critical: "bg-foreground",
  high: "bg-foreground/60",
  medium: "bg-foreground/35",
  low: "bg-foreground/20",
};

/**
 * Group violations by employee_name. Sorted so the worst-severity
 * employee (highest total severity score, ties broken by violation
 * count) appears first. Collapsed cards then surface the most
 * urgent work at the top without the user having to sort.
 */
function groupByEmployee(violations: Violation[]): EmployeeGroup[] {
  const byEmployee = new Map<string, Violation[]>();
  for (const v of violations) {
    const key = v.employee_name || "Unnamed";
    if (!byEmployee.has(key)) byEmployee.set(key, []);
    byEmployee.get(key)!.push(v);
  }

  const groups: EmployeeGroup[] = [];
  for (const [name, list] of byEmployee.entries()) {
    const severityCounts: Record<ViolationSeverity, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    for (const v of list) {
      const s = (v.severity || "low") as ViolationSeverity;
      if (s in severityCounts) severityCounts[s]++;
    }
    // Worst severity wins; ties broken by violation count
    const topSeverity = (Object.entries(severityCounts) as [
      ViolationSeverity,
      number,
    ][])
      .filter(([, n]) => n > 0)
      .sort(
        ([a, na], [b, nb]) =>
          SEVERITY_RANK[a] - SEVERITY_RANK[b] || nb - na,
      )[0]?.[0] || "low";

    groups.push({
      employee_name: name,
      violations: list,
      severityCounts,
      topSeverity,
    });
  }

  // Sort groups: critical employees first, then by total violation count desc
  groups.sort((a, b) => {
    const sevDiff = SEVERITY_RANK[a.topSeverity] - SEVERITY_RANK[b.topSeverity];
    if (sevDiff !== 0) return sevDiff;
    return b.violations.length - a.violations.length;
  });

  return groups;
}

function isMultiStepFix(fix: string): boolean {
  return (
    fix.includes("\n") ||
    fix.includes("•") ||
    fix.includes("-") ||
    fix.includes("*")
  );
}

function getFixPreview(fix: string): string {
  const lines = fix.split("\n");
  const first = lines[0] || fix;
  return first.length > 100 ? first.substring(0, 100) + "…" : first;
}

export function ViolationsTable({ violations }: ViolationsTableProps) {
  // Group by default; flat fallback
  const [groupBy, setGroupBy] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [showUnresolved, setShowUnresolved] = useState(false);
  // Track which employee cards are expanded. Default to top 3 expanded so
  // the page isn't wall-to-wall collapsed when a 100-row batch loads.
  const [expandedEmployees, setExpandedEmployees] = useState<Set<string>>(
    new Set(),
  );

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    debounceTimerRef.current = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 250);
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [searchQuery]);

  // Apply search + severity + unresolved filters to the underlying violations
  const filteredViolations = useMemo(() => {
    let result = violations;

    if (debouncedSearch) {
      const q = debouncedSearch.toLowerCase();
      result = result.filter(
        (v) =>
          v.employee_name?.toLowerCase().includes(q) ||
          v.violation_type?.replace(/_/g, " ").toLowerCase().includes(q) ||
          v.description?.toLowerCase().includes(q),
      );
    }

    if (severityFilter !== "all") {
      result = result.filter(
        (v) => v.severity?.toLowerCase() === severityFilter.toLowerCase(),
      );
    }

    if (showUnresolved) {
      result = result.filter((v) => !v.resolved);
    }

    return result;
  }, [violations, debouncedSearch, severityFilter, showUnresolved]);

  const groups = useMemo(
    () => groupByEmployee(filteredViolations),
    [filteredViolations],
  );

  // Persist the user's manual expand/collapse choices across filter
  // changes — if John Doe was expanded, he stays expanded when the
  // severity filter narrows. When the user lands on the page (or
  // toggles group-by off then on), cards start collapsed.
  useEffect(() => {
    if (!groupBy) return;
    setExpandedEmployees((prev) => {
      const next = new Set<string>();
      const stillPresent = new Set(groups.map((g) => g.employee_name));
      for (const name of prev) {
        if (stillPresent.has(name)) next.add(name);
      }
      return next;
    });
  }, [groupBy, groups]);

  const toggleEmployee = (name: string) => {
    setExpandedEmployees((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const expandAll = () => {
    setExpandedEmployees(new Set(groups.map((g) => g.employee_name)));
  };
  const collapseAll = () => {
    setExpandedEmployees(new Set());
  };

  const clearFilters = () => {
    setSearchQuery("");
    setDebouncedSearch("");
    setSeverityFilter("all");
    setShowUnresolved(false);
  };

  const activeFilterCount =
    (debouncedSearch ? 1 : 0) +
    (severityFilter !== "all" ? 1 : 0) +
    (showUnresolved ? 1 : 0);

  if (violations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-border bg-card py-16 text-center">
        <p className="text-base text-foreground">
          No violations found. Payroll is compliant.
        </p>
      </div>
    );
  }

  return (
    <TooltipProvider>
      {/* Filter bar */}
      <Card className="mb-4">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search employee, violation, or description"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                aria-label="Search violations"
              />
            </div>

            {/* Severity filter */}
            <div className="w-full md:w-44">
              <Select
                value={severityFilter}
                onValueChange={setSeverityFilter}
              >
                <SelectTrigger aria-label="Filter by severity">
                  <SelectValue placeholder="All severities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All severities</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Group toggle */}
            <div className="flex items-center gap-2">
              <Switch
                id="group-by-employee"
                checked={groupBy}
                onCheckedChange={setGroupBy}
                aria-label="Group by employee"
              />
              <Label
                htmlFor="group-by-employee"
                className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-sm"
              >
                {groupBy ? (
                  <Users className="h-3.5 w-3.5 text-muted-foreground" />
                ) : (
                  <Rows3 className="h-3.5 w-3.5 text-muted-foreground" />
                )}
                Group by employee
              </Label>
            </div>
          </div>

          {/* Second row — only-unresolved + clear + counts */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <div className="flex items-center gap-2">
              <Switch
                id="show-unresolved"
                checked={showUnresolved}
                onCheckedChange={setShowUnresolved}
                aria-label="Show only unresolved violations"
              />
              <Label
                htmlFor="show-unresolved"
                className="cursor-pointer whitespace-nowrap text-sm"
              >
                Only unresolved
              </Label>
            </div>

            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span aria-live="polite">
                {groupBy
                  ? `${groups.length} ${groups.length === 1 ? "employee" : "employees"} · ${filteredViolations.length} ${filteredViolations.length === 1 ? "issue" : "issues"}`
                  : `${filteredViolations.length} of ${violations.length} ${filteredViolations.length === 1 ? "violation" : "violations"}`}
              </span>
              {activeFilterCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="h-7 px-2 text-xs"
                >
                  <X className="mr-1 h-3 w-3" />
                  Clear filters
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Body — empty filtered state */}
      {filteredViolations.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-border bg-card py-12 text-center">
          <p className="text-sm text-muted-foreground">
            No violations match your filters.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={clearFilters}
            className="mt-4"
          >
            Clear filters
          </Button>
        </div>
      ) : groupBy ? (
        // GROUPED VIEW
        <div className="space-y-2">
          {/* Expand/collapse all — only when the list is long */}
          {groups.length > 3 && (
            <div className="flex justify-end gap-1 pb-1 text-xs">
              <button
                type="button"
                onClick={expandAll}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                Expand all
              </button>
              <span className="text-muted-foreground">·</span>
              <button
                type="button"
                onClick={collapseAll}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                Collapse all
              </button>
            </div>
          )}

          {groups.map((group) => {
            const isExpanded = expandedEmployees.has(group.employee_name);
            return (
              <EmployeeCard
                key={group.employee_name}
                group={group}
                isExpanded={isExpanded}
                onToggle={() => toggleEmployee(group.employee_name)}
              />
            );
          })}
        </div>
      ) : (
        // FLAT FALLBACK — preserved for users who still want the original view
        <FlatViolationList violations={filteredViolations} />
      )}
    </TooltipProvider>
  );
}

/* ------------------------------------------------------------------ */
/* Employee card                                                       */
/* ------------------------------------------------------------------ */

function EmployeeCard({
  group,
  isExpanded,
  onToggle,
}: {
  group: EmployeeGroup;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const initials = useMemo(() => {
    const parts = group.employee_name.trim().split(/\s+/);
    return (
      (parts[0]?.[0] || "") + (parts[parts.length - 1]?.[0] || "")
    ).toUpperCase() || "?";
  }, [group.employee_name]);

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-accent/40"
        aria-expanded={isExpanded}
      >
        {/* Avatar */}
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-background text-xs font-medium tabular-nums text-foreground">
          {initials}
        </div>

        {/* Name + summary */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-medium text-foreground">
              {group.employee_name}
            </span>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {group.violations.length}{" "}
              {group.violations.length === 1 ? "issue" : "issues"}
            </span>
          </div>

          {/* Severity dots — inline summary, single ink */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {(["critical", "high", "medium", "low"] as ViolationSeverity[])
              .filter((s) => group.severityCounts[s] > 0)
              .map((s) => (
                <span key={s} className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      SEVERITY_DOT[s],
                    )}
                  />
                  <span className="font-mono tabular-nums text-foreground">
                    {group.severityCounts[s]}
                  </span>
                  <span>{SEVERITY_LABEL[s].toLowerCase()}</span>
                </span>
              ))}
          </div>
        </div>

        {/* Worst-severity chip */}
        <Badge
          variant="outline"
          className="hidden shrink-0 text-[10px] font-normal uppercase tracking-[0.22em] sm:inline-flex"
        >
          {SEVERITY_LABEL[group.topSeverity]}
        </Badge>

        {/* Chevron */}
        {isExpanded ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}
      </button>

      {isExpanded && (
        <div className="border-t border-border bg-background">
          {group.violations.map((v, idx) => (
            <ViolationRow
              key={v.id}
              violation={v}
              isLast={idx === group.violations.length - 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Single violation row (inside an expanded employee card)             */
/* ------------------------------------------------------------------ */

function ViolationRow({
  violation,
  isLast,
}: {
  violation: Violation;
  isLast: boolean;
}) {
  const [showFullFix, setShowFullFix] = useState(false);
  const hasMultiStep =
    violation.suggested_fix && isMultiStepFix(violation.suggested_fix);

  return (
    <div
      className={cn(
        "px-4 py-4 sm:px-6",
        !isLast && "border-b border-border",
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span
          className={cn(
            "h-1.5 w-1.5 shrink-0 rounded-full",
            SEVERITY_DOT[violation.severity as ViolationSeverity] ??
              "bg-foreground/30",
          )}
        />
        <span className="text-sm font-medium text-foreground">
          {violation.violation_type.replace(/_/g, " ")}
        </span>
        <Badge
          variant="outline"
          className="text-[10px] font-normal uppercase tracking-[0.22em]"
        >
          {SEVERITY_LABEL[violation.severity as ViolationSeverity] ??
            violation.severity}
        </Badge>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-foreground">
        {violation.description}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {violation.law_citation && (
          <span>
            <span className="text-muted-foreground/70">Citation:</span>{" "}
            <CitationLink citation={violation.law_citation} />
          </span>
        )}
        {violation.penalty_estimate && (
          <span>
            <span className="text-muted-foreground/70">Penalty:</span>{" "}
            <span className="text-foreground">{violation.penalty_estimate}</span>
          </span>
        )}
      </div>

      {violation.suggested_fix && (
        <div className="mt-3 rounded-md border-l border-foreground/30 bg-card/50 px-3 py-2">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-foreground">
                {hasMultiStep && !showFullFix
                  ? getFixPreview(violation.suggested_fix)
                  : violation.suggested_fix}
              </p>
              {hasMultiStep && (
                <button
                  type="button"
                  onClick={() => setShowFullFix((v) => !v)}
                  className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                >
                  {showFullFix ? (
                    <>
                      <ChevronUp className="h-3 w-3" />
                      Hide steps
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-3 w-3" />
                      View all steps
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Flat fallback list — same shape as the original table                */
/* ------------------------------------------------------------------ */

function FlatViolationList({ violations }: { violations: Violation[] }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="grid grid-cols-[1fr_1fr_120px] gap-4 border-b border-border px-4 py-3 text-xs font-normal uppercase tracking-[0.22em] text-muted-foreground">
        <span>Employee</span>
        <span>Issue</span>
        <span className="text-right">Severity</span>
      </div>
      {violations.map((v, idx) => (
        <div
          key={v.id}
          className={cn(
            "grid grid-cols-[1fr_1fr_120px] gap-4 px-4 py-3 text-sm",
            idx !== violations.length - 1 && "border-b border-border",
          )}
        >
          <span className="font-medium text-foreground">
            {v.employee_name}
          </span>
          <span className="text-foreground">
            {v.violation_type.replace(/_/g, " ")}
          </span>
          <div className="flex items-center justify-end gap-1.5">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                SEVERITY_DOT[v.severity as ViolationSeverity] ??
                  "bg-foreground/30",
              )}
            />
            <span className="text-xs text-muted-foreground">
              {SEVERITY_LABEL[v.severity as ViolationSeverity] ?? v.severity}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
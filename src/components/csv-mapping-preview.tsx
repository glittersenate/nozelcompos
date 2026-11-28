"use client";

import Papa from "papaparse";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  X,
} from "lucide-react";
import {
  type ParsedCSVResult,
  type EmployeeRecord,
  applyColumnMappings,
  normalizeColumnName,
} from "@/lib/csv-parser";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface CSVMappingPreviewProps {
  file: File;
  parseResult: ParsedCSVResult;
  onMappingsApplied: (
    data: File | EmployeeRecord[],
    previewId?: string | null,
    userReviewedFields?: Array<{ rowIndex: number; field: string }>,
  ) => void;
  onCancel: () => void;
  previewId?: string | null;
}

const CANONICAL_FIELDS = [
  "name",
  "location",
  "hours_worked",
  "gross_pay",
  "hourly_rate",
  "salary",
  "classification",
  "industry",
  "region",
  "job_title",
  "pay_type",
  "rest_break_pay",
];

const PREVIEW_ROW_LIMIT = 10;

const canonicalFromHeader = (
  header: string,
  mapping: Record<string, string>,
): string => {
  const mapped = mapping[header];
  if (mapped) return mapped;
  return normalizeColumnName(header);
};

export function CSVMappingPreview({
  file,
  parseResult,
  onMappingsApplied,
  onCancel,
  previewId,
}: CSVMappingPreviewProps) {
  const { toast } = useToast();
  // Portal target — null during SSR/initial render, set to document.body
  // on mount. Keeps SSR clean (no `document` reference on the server).
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPortalTarget(document.body);

    // Lock body scroll while the modal is open. Saved & restored so
    // other modals (e.g. the corrections dialog) don't lose their own
    // scroll state if they ever nest.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);
  const [mappings, setMappings] = useState<Record<string, string>>(
    parseResult.suggestedMappings || {},
  );
  const [isApplying, setIsApplying] = useState(false);
  const [previewHeaders, setPreviewHeaders] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<Record<string, any>[]>([]);
  const [rowLimit, setRowLimit] = useState(PREVIEW_ROW_LIMIT);
  const [isPreviewLoading, setIsPreviewLoading] = useState(true);
  const [showAIFix, setShowAIFix] = useState(false);
  const [correctedData, setCorrectedData] = useState<
    Record<string, any>[] | null
  >(null);
  const [corrections, setCorrections] = useState<any[]>([]);
  const [isFixing, setIsFixing] = useState(false);

  // Manual edit state
  const [editMode, setEditMode] = useState(false);
  const [editingCell, setEditingCell] = useState<{
    row: number;
    field: string;
  } | null>(null);
  const [localEdits, setLocalEdits] = useState<
    Record<number, Record<string, string>>
  >({});

  const hasSuggestedMappings =
    Object.keys(parseResult.suggestedMappings ?? {}).length > 0;
  const hasDataIssues = useMemo(() => {
    const issues = parseResult.dataIssues;
    return (
      (issues?.missingNameRows?.length ?? 0) > 0 ||
      (issues?.negativePayRows?.length ?? 0) > 0 ||
      (issues?.invalidHoursRows?.length ?? 0) > 0 ||
      (issues?.missingHourlyRateRows?.length ?? 0) > 0 ||
      (issues?.anomalies?.length ?? 0) > 0
    );
  }, [parseResult.dataIssues]);

  useEffect(() => {
    let isMounted = true;
    const loadPreview = async () => {
      try {
        setIsPreviewLoading(true);
        const text = await file.text();
        Papa.parse(text, {
          header: true,
          skipEmptyLines: true,
          dynamicTyping: true,
          preview: PREVIEW_ROW_LIMIT,
          complete: (results) => {
            if (!isMounted) return;
            setPreviewRows(
              (results.data as Record<string, any>[]).slice(
                0,
                PREVIEW_ROW_LIMIT,
              ),
            );
            setPreviewHeaders(results.meta.fields || []);
            setIsPreviewLoading(false);
          },
          error: (err: any) => {
            if (!isMounted) return;
            toast({
              title: "Preview failed",
              description: err.message,
              variant: "destructive",
            });
            setIsPreviewLoading(false);
          },
        });
      } catch (err) {
        if (!isMounted) return;
        toast({
          title: "Preview failed",
          description:
            err instanceof Error ? err.message : "Could not read CSV file",
          variant: "destructive",
        });
        setIsPreviewLoading(false);
      }
    };

    loadPreview();
    return () => {
      isMounted = false;
    };
  }, [file, toast]);

  // Load all rows (no preview) when user requests to see full dataset
  const loadAllRows = async () => {
    try {
      setIsPreviewLoading(true);
      const text = await file.text();
      Papa.parse(text, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true,
        complete: (results) => {
          const rows = results.data as Record<string, any>[];
          setPreviewRows(rows);
          setPreviewHeaders(results.meta.fields || []);
          setRowLimit(rows.length);
          setIsPreviewLoading(false);
        },
        error: (err: any) => {
          toast({
            title: "Preview failed",
            description: err.message,
            variant: "destructive",
          });
          setIsPreviewLoading(false);
        },
      });
    } catch (err) {
      toast({
        title: "Preview failed",
        description:
          err instanceof Error ? err.message : "Could not read CSV file",
        variant: "destructive",
      });
      setIsPreviewLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(max-width: 640px)");
    const updateLimit = () => setRowLimit(mql.matches ? 5 : PREVIEW_ROW_LIMIT);
    updateLimit();
    mql.addEventListener("change", updateLimit);
    return () => mql.removeEventListener("change", updateLimit);
  }, []);

  const issueBadges = useMemo(() => {
    const badges: { label: string; variant?: "destructive" | "outline" }[] = [];
    if (hasSuggestedMappings) {
      badges.push({ label: "Column mapping needed", variant: "outline" });
    }
    const missingCount = parseResult.dataIssues?.missingNameRows?.length ?? 0;
    if (missingCount > 0) {
      badges.push({
        label: `${missingCount} missing names`,
        variant: "destructive",
      });
    }
    const negPay = parseResult.dataIssues?.negativePayRows?.length ?? 0;
    if (negPay > 0) {
      badges.push({
        label: `${negPay} negative pay values`,
        variant: "outline",
      });
    }
    const anomalies = parseResult.dataIssues?.anomalies?.length ?? 0;
    if (anomalies > 0) {
      badges.push({ label: "Data quality risks", variant: "outline" });
    }
    return badges;
  }, [hasSuggestedMappings, parseResult.dataIssues]);

  const hasMissingNames =
    (parseResult.dataIssues?.missingNameRows?.length ?? 0) > 0;
  const hasNegativePay =
    (parseResult.dataIssues?.negativePayRows?.length ?? 0) > 0;
  const hasAnomalies = (parseResult.dataIssues?.anomalies?.length ?? 0) > 0;
  const shouldShowAIFix = hasMissingNames || hasNegativePay || hasAnomalies;

  const handleAIAutoFix = async () => {
    setIsFixing(true);
    try {
      const response = await fetch("/api/csv/preview-corrections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeRecords: parseResult.data,
          dataIssues: parseResult.dataIssues,
        }),
      });

      const result = await response.json();
      if (result.success) {
        setCorrectedData(result.corrected_data);
        setCorrections(result.corrections_applied);
        setShowAIFix(true);
        toast({
          title: "Auto-corrections ready",
          description: `${result.total_corrections} fixes applied`,
        });
      } else {
        toast({
          title: "Auto-fix failed",
          description: result.error || "Unknown error",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Auto-fix failed",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsFixing(false);
    }
  };

  const handleCellClick = (rowIdx: number, field: string) => {
    if (!editMode) return;
    setEditingCell({ row: rowIdx, field });
  };

  const handleCellChange = (rowIdx: number, field: string, value: string) => {
    // Get the canonical field name for this header
    const canonicalField = canonicalFromHeader(field, mappings);

    setLocalEdits((prev) => ({
      ...prev,
      [rowIdx]: { ...prev[rowIdx], [canonicalField]: value },
    }));
  };

  const handleToggleEditMode = () => {
    // Just toggle edit mode, preserve edits
    setEditingCell(null);
    setEditMode(!editMode);
  };

  const handleApplyManualEdits = async () => {
    setIsApplying(true);
    try {
      // Use parseResult.data as the base (already parsed and validated)
      // Apply manual edits on top of it
      const editedData = parseResult.data.map((row, idx) => {
        if (localEdits[idx]) {
          return { ...row, ...localEdits[idx] };
        }
        return row;
      });

      console.log("Edited parseResult.data:", editedData);
      console.log("Is array?", Array.isArray(editedData));

      // Construct userReviewedFields
      const userReviewedFields: Array<{ rowIndex: number; field: string }> = [];
      Object.entries(localEdits).forEach(([rowStr, fieldEdits]) => {
        const rowIndex = Number(rowStr) + 1; // 1-indexed
        Object.keys(fieldEdits).forEach((field) => {
          userReviewedFields.push({ rowIndex, field });
        });
      });

      // Pass all corrected data - parseResult.data is already in EmployeeRecord format
      onMappingsApplied(editedData as any, previewId, userReviewedFields);
    } catch (error) {
      console.error("Error in handleApplyManualEdits:", error);
      toast({
        title: "Error applying edits",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsApplying(false);
    }
  };

  const handleApplyAndContinue = async () => {
    setIsApplying(true);
    try {
      const hasLocalEdits = Object.keys(localEdits).length > 0;

      if (showAIFix && correctedData) {
        // Use corrected data instead of remapped file
        const userReviewedFields: Array<{ rowIndex: number; field: string }> = [];
        corrections.forEach((c) => {
          userReviewedFields.push({
            rowIndex: c.employee_index + 1,
            field: c.field,
          });
        });
        // If there are manual edits on top of AI corrections, merge them
        const finalData = hasLocalEdits
          ? correctedData.map((row, idx) => {
              if (localEdits[idx]) {
                return { ...row, ...localEdits[idx] };
              }
              return row;
            })
          : correctedData;

        // Add local manual edits to userReviewedFields
        if (hasLocalEdits) {
          Object.entries(localEdits).forEach(([rowStr, fieldEdits]) => {
            const rowIndex = Number(rowStr) + 1;
            Object.keys(fieldEdits).forEach((field) => {
              if (!userReviewedFields.some((f) => f.rowIndex === rowIndex && f.field === field)) {
                userReviewedFields.push({ rowIndex, field });
              }
            });
          });
        }

        console.log("Passing previewId to onMappingsApplied:", previewId);
        onMappingsApplied(finalData as any, previewId, userReviewedFields);
      } else if (hasLocalEdits) {
        // If the user made manual edits and then clicked "Apply & continue" (or "Done editing" then "Apply & continue")
        const editedData = parseResult.data.map((row, idx) => {
          if (localEdits[idx]) {
            return { ...row, ...localEdits[idx] };
          }
          return row;
        });

        const userReviewedFields: Array<{ rowIndex: number; field: string }> = [];
        Object.entries(localEdits).forEach(([rowStr, fieldEdits]) => {
          const rowIndex = Number(rowStr) + 1;
          Object.keys(fieldEdits).forEach((field) => {
            userReviewedFields.push({ rowIndex, field });
          });
        });

        console.log("Applying manual edits and continuing:", editedData);
        onMappingsApplied(editedData as any, previewId, userReviewedFields);
      } else {
        // Existing mapping logic
        const applicableMappings = Object.fromEntries(
          Object.entries(mappings).filter(
            ([, target]) => target && target !== "",
          ),
        );
        const remappedFile = await applyColumnMappings(
          file,
          applicableMappings,
        );
        toast({
          title: "Mappings applied",
          description: "CSV reparsed successfully",
        });
        onMappingsApplied(remappedFile);
      }
    } catch (error) {
      toast({
        title: "Mapping failed",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsApplying(false);
    }
  };

  // Render into document.body via a portal so the modal escapes any
  // ancestor containing block (transforms, filters, etc. that would
  // re-parent `position: fixed`). Until the effect runs on mount,
  // render nothing — avoids an SSR mismatch.
  if (!portalTarget) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      {/* ── Header — V2 eyebrow pattern. Mono-caps "REVIEW DATA" tag above
          the filename, then a single quiet subtitle. No decorative dashes. */}
      <div className="border-b border-border px-6 py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
            Review data
          </p>
          <h1 className="mt-1 truncate font-mono text-sm text-foreground">
            {file.name}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Address issues before processing
          </p>
        </div>
        <button
          onClick={onCancel}
          className="rounded-md p-2 transition-colors hover:bg-accent"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* ── Main content — scrolls independently. Inner column is capped
          so wide tables don't stretch the modal edge to edge. */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-7xl space-y-6 p-6">
          {/* ── Issue badges — sit on the canvas, no wrapping card. The
              variant does the work (destructive for missing names, outline
              for the rest). Single hairline divider below them. */}
          {issueBadges.length > 0 && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {issueBadges.map((badge) => (
                  <Badge
                    key={badge.label}
                    variant={badge.variant ?? "outline"}
                    className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-normal"
                  >
                    <AlertCircle className="h-3 w-3" />
                    {badge.label}
                  </Badge>
                ))}
              </div>
              <div className="border-t border-border" />
            </>
          )}

          {/* ── Column Mapping — lifted into a Card so it reads as a
              distinct unit. Inner rows are clean rows, no double borders. */}
          {hasSuggestedMappings && (
            <Card>
              <CardContent className="space-y-3 p-5">
                <p className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                  Map columns
                </p>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {Object.entries(parseResult.suggestedMappings ?? {}).map(
                    ([originalCol]) => (
                      <div
                        key={originalCol}
                        className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-md border border-border bg-background p-3 transition-colors hover:bg-muted/50"
                      >
                        <div className="flex min-w-[200px] items-center gap-2">
                          <span className="truncate text-sm font-medium text-foreground">
                            {originalCol}
                          </span>
                          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                        </div>
                        <Select
                          value={mappings[originalCol] || ""}
                          onValueChange={(value) => {
                            setMappings((prev) => ({
                              ...prev,
                              [originalCol]: value,
                            }));
                          }}
                        >
                          <SelectTrigger
                            className="w-full sm:w-60"
                            aria-label={`Map ${originalCol} to canonical field`}
                          >
                            <SelectValue placeholder="Select target column" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="">Skip this column</SelectItem>
                            {CANONICAL_FIELDS.map((field) => (
                              <SelectItem key={field} value={field}>
                                {field}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ),
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* ── Data Preview — Card with overflow-hidden so the inner
              scroll shadow doesn't leak past the Card border. Edit-mode
              banner replaces the floating alert card. Cell stripes are
              gone; issues are read through the corrected value's weight
              and the muted-foreground empty-value treatment. */}
          <Card>
            <CardContent className="space-y-3 p-0">
              {editMode && (
                <div className="flex items-center justify-between border-b border-border px-5 py-3">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-muted-foreground" />
                    <p className="text-sm text-foreground">
                      <span className="font-medium">Edit mode active</span>{" "}
                      — click any cell to edit
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleToggleEditMode}
                    className="text-xs"
                  >
                    Done editing
                  </Button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 pt-4 text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <AlertTriangle className="h-3 w-3" />
                  Preview first {Math.min(previewRows.length, rowLimit)} rows
                </span>
                <span className="text-xs font-normal normal-case text-muted-foreground">
                  Showing {Math.min(rowLimit, previewRows.length)} of{" "}
                  {parseResult.totalRows}
                </span>
                {previewRows.length <
                  (parseResult.totalRows || previewRows.length) && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={loadAllRows}
                      disabled={isPreviewLoading}
                      className="ml-auto text-xs"
                    >
                      Show all {parseResult.totalRows}
                    </Button>
                  )}
                {previewRows.length > PREVIEW_ROW_LIMIT && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setRowLimit(PREVIEW_ROW_LIMIT)}
                    disabled={isPreviewLoading}
                    className="ml-auto text-xs"
                  >
                    Show first {PREVIEW_ROW_LIMIT}
                  </Button>
                )}
              </div>

              {isPreviewLoading && (
                <div className="flex items-center gap-2 px-5 pb-3 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Preparing preview…
                </div>
              )}

              <div className="overflow-x-auto border-t border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12 text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                        #
                      </TableHead>
                      {previewHeaders.map((header) => (
                        <TableHead
                          key={header}
                          className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground"
                        >
                          <span className="block max-w-[180px] truncate text-foreground">
                            {header}
                          </span>
                          {mappings[header] && (
                            <span className="mt-1 inline-flex items-center gap-1 font-mono text-[10px] font-normal normal-case tracking-normal text-muted-foreground">
                              <ArrowRight className="h-3 w-3" />
                              {mappings[header]}
                            </span>
                          )}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewRows.slice(0, rowLimit).map((row, idx) => {
                      const rowNumber = idx + 1;
                      return (
                        <TableRow key={idx}>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {rowNumber}
                          </TableCell>
                          {previewHeaders.map((header) => {
                            const value = (row as Record<string, any>)[header];
                            const editedValue = localEdits[idx]?.[header];
                            const canonical = canonicalFromHeader(
                              header,
                              mappings,
                            );

                            // AI correction match for this cell
                            const correction = corrections.find(
                              (c) =>
                                c.employee_index === idx &&
                                c.field === canonical,
                            );
                            const correctedValue = correction?.after;

                            // Priority: manual edit > AI correction > original
                            const displayValue =
                              editedValue ?? correctedValue ?? value;
                            const hasCorrection = correction && !editedValue;
                            const isEdited =
                              editedValue && editedValue !== value;

                            const isEditing =
                              editMode &&
                              editingCell?.row === idx &&
                              editingCell?.field === header;

                            return (
                              <TableCell
                                key={header}
                                className={cn(
                                  "p-0",
                                  editMode &&
                                    !isEditing &&
                                    "cursor-pointer hover:bg-muted/30",
                                )}
                                onClick={() => handleCellClick(idx, header)}
                              >
                                {isEditing ? (
                                  <input
                                    autoFocus
                                    type="text"
                                    value={displayValue ?? ""}
                                    onChange={(e) =>
                                      handleCellChange(
                                        idx,
                                        header,
                                        e.target.value,
                                      )
                                    }
                                    onBlur={() => setEditingCell(null)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        setEditingCell(null);
                                      }
                                      if (e.key === "Escape") {
                                        setLocalEdits((prev) => {
                                          const next = { ...prev };
                                          delete next[idx]?.[header];
                                          return next;
                                        });
                                        setEditingCell(null);
                                      }
                                    }}
                                    className="w-full rounded border border-foreground/40 bg-background px-3 py-2 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-foreground/20"
                                  />
                                ) : (
                                  <span className="inline-block px-3 py-2 font-mono text-sm">
                                    {isEdited || hasCorrection ? (
                                      <span className="font-medium text-foreground">
                                        {displayValue ?? ""}
                                      </span>
                                    ) : (
                                      <span
                                        className={
                                          !value
                                            ? "text-muted-foreground"
                                            : "text-foreground"
                                        }
                                      >
                                        {displayValue ?? ""}
                                      </span>
                                    )}
                                  </span>
                                )}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* ── Auto-Fix — inline block, no card chrome. A hairline
              divider sits above it so the data preview closes cleanly. */}
          {hasDataIssues && shouldShowAIFix && !showAIFix && !editMode && (
            <div className="border-t border-border pt-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Resolve data issues
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Auto-fix common issues, or edit cells manually
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleToggleEditMode}
                    className="whitespace-nowrap"
                  >
                    Edit manually
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleAIAutoFix}
                    disabled={isFixing}
                    className="whitespace-nowrap gap-2"
                  >
                    {isFixing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Analyzing
                      </>
                    ) : (
                      "Run auto-fix"
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* ── Corrections — Card with reduced padding. Mono-caps
              TableHead. The "fixes" badge stays top-right as a count. */}
          {showAIFix && correctedData && correctedData.length > 0 && (
            <Card>
              <CardContent className="space-y-3 p-3">
                <div className="flex items-center justify-between px-2 pt-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                    <p className="text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                      Data corrections
                    </p>
                  </div>
                  <Badge
                    variant="secondary"
                    className="px-2 py-0.5 text-[10px] font-normal"
                  >
                    {corrections.length}{" "}
                    {corrections.length === 1 ? "fix" : "fixes"}
                  </Badge>
                </div>

                <div className="overflow-x-auto rounded-md border border-border">
                  <Table className="text-xs">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="h-9 w-12 text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                          Row
                        </TableHead>
                        <TableHead className="h-9 text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                          Field
                        </TableHead>
                        <TableHead className="h-9 text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                          Original
                        </TableHead>
                        <TableHead className="h-9 text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                          Corrected
                        </TableHead>
                        <TableHead className="h-9 max-w-xs text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground">
                          Reason
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {corrections.map((correction, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {correction.employee_index + 1}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-foreground">
                            {correction.field}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground line-through">
                            {String(correction.before)}
                          </TableCell>
                          <TableCell className="font-mono text-xs font-medium text-foreground">
                            {String(correction.after)}
                          </TableCell>
                          <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                            {correction.reason}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* ── Footer — two buttons. Cancel closes the modal; the primary
          button label reflects what the next click does (Apply edits in
          edit mode, Apply corrections after AI-fix, Apply & continue
          otherwise). The Auto-map and Cancel Edits buttons are gone —
          auto-map happens automatically from the suggestedMappings the
          server pre-populated, and the in-table "Done editing" toggle
          already lets the user exit edit mode. */}
      <div className="flex flex-col-reverse gap-2 border-t border-border px-6 py-4 sm:flex-row sm:justify-end">
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={isApplying || isFixing}
        >
          Cancel
        </Button>
        <Button
          onClick={editMode ? handleApplyManualEdits : handleApplyAndContinue}
          disabled={isApplying}
          className="gap-2"
        >
          {isApplying && <Loader2 className="h-4 w-4 animate-spin" />}
          {editMode
            ? "Apply edits"
            : showAIFix
              ? "Apply corrections"
              : "Apply & continue"}
        </Button>
      </div>
    </div>,
    portalTarget,
  );
}

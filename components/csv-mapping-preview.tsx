"use client";

import Papa from "papaparse";
import { useEffect, useMemo, useState } from "react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import {
  type ParsedCSVResult,
  type EmployeeRecord,
  applyColumnMappings,
  normalizeColumnName,
} from "@/lib/csv-parser";
import { useToast } from "@/hooks/use-toast";

interface CSVMappingPreviewProps {
  file: File;
  parseResult: ParsedCSVResult;
  onMappingsApplied: (
    data: File | EmployeeRecord[],
    previewId?: string | null,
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
  const [overlayVisible, setOverlayVisible] = useState(false);
  const [overlayMode, setOverlayMode] = useState<"preview" | "fix" | null>(
    null,
  );
  const overlayStartRef = useRef<number | null>(null);
  const MIN_OVERLAY_MS = 700;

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

  const missingNameSet = useMemo(
    () => new Set(parseResult.dataIssues?.missingNameRows ?? []),
    [parseResult.dataIssues?.missingNameRows],
  );
  const negativePaySet = useMemo(
    () => new Set(parseResult.dataIssues?.negativePayRows ?? []),
    [parseResult.dataIssues?.negativePayRows],
  );
  const invalidHoursSet = useMemo(
    () => new Set(parseResult.dataIssues?.invalidHoursRows ?? []),
    [parseResult.dataIssues?.invalidHoursRows],
  );
  const missingHourlyRateSet = useMemo(
    () => new Set(parseResult.dataIssues?.missingHourlyRateRows ?? []),
    [parseResult.dataIssues?.missingHourlyRateRows],
  );

  useEffect(() => {
    let isMounted = true;
    const loadPreview = async () => {
      try {
        setIsPreviewLoading(true);
        showOverlay("preview");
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
            hideOverlayAfterMin();
          },
          error: (err: any) => {
            if (!isMounted) return;
            toast({
              title: "Preview failed",
              description: err.message,
              variant: "destructive",
            });
            setIsPreviewLoading(false);
            hideOverlayAfterMin();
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
        hideOverlayAfterMin();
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
    showOverlay("fix");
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
      hideOverlayAfterMin();
    }
  };

  const showOverlay = (mode: "preview" | "fix") => {
    setOverlayMode(mode);
    setOverlayVisible(true);
    overlayStartRef.current = Date.now();
  };

  const hideOverlayAfterMin = () => {
    const started = overlayStartRef.current ?? Date.now();
    const elapsed = Date.now() - started;
    const remaining = Math.max(MIN_OVERLAY_MS - elapsed, 0);
    setTimeout(() => {
      setOverlayVisible(false);
      setOverlayMode(null);
      overlayStartRef.current = null;
    }, remaining);
  };
  const handleAutoMap = () => {
    const count = Object.keys(parseResult.suggestedMappings ?? {}).length;
    setMappings(parseResult.suggestedMappings ?? {});
    toast({
      title: "Auto-mapped columns",
      description: `${count} column${
        count === 1 ? "" : "s"
      } mapped successfully`,
    });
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

      // Pass all corrected data - parseResult.data is already in EmployeeRecord format
      onMappingsApplied(editedData as any, previewId);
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
      if (showAIFix && correctedData) {
        // Use corrected data instead of remapped file
        console.log("Passing previewId to onMappingsApplied:", previewId);
        onMappingsApplied(correctedData as any, previewId);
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

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      {/* Header with close button */}
      <div className="border-b border-border px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-base font-medium text-foreground">Review data</h1>
          <p className="text-xs text-muted-foreground mt-1 font-mono">
            {file.name} — Address issues before processing
          </p>
        </div>
        <button
          onClick={onCancel}
          className="rounded-md hover:bg-accent p-2 transition-colors"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main content */}
      <ScrollArea className="flex-1 overflow-hidden">
        <div className="space-y-6 p-6 max-w-7xl mx-auto">
          {/* Issue badges - Professional styling */}
          {issueBadges.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {issueBadges.map((badge) => (
                <Badge
                  key={badge.label}
                  variant={badge.variant ?? "outline"}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-normal"
                >
                  <AlertCircle className="h-3.5 w-3.5" />
                  {badge.label}
                </Badge>
              ))}
            </div>
          )}

          {/* Column Mapping Section */}
          {hasSuggestedMappings && (
            <div className="space-y-3 border border-border p-5 rounded-md">
              <h3 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                Map columns
              </h3>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {Object.entries(parseResult.suggestedMappings ?? {}).map(
                  ([originalCol, suggested]) => (
                    <div
                      key={originalCol}
                      className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-md border border-border bg-background p-3 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-[200px]">
                        <span className="text-sm font-medium truncate text-foreground">
                          {originalCol}
                        </span>
                        <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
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
            </div>
          )}

          {/* Data Preview Table */}
          <div className="space-y-3">
            {/* Edit mode indicator */}
            {editMode && (
              <div className="bg-card border border-border rounded-md p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-muted-foreground" />
                  <p className="text-sm text-foreground">
                    <span className="font-medium">Edit mode active</span> —
                    Click any cell to edit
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
            {/* Loading indicator for preview parsing */}
            {isPreviewLoading && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Preparing preview…
              </div>
            )}
            <div className="flex items-center gap-2 text-xs font-normal uppercase tracking-wider text-muted-foreground">
              <AlertTriangle className="h-3 w-3" />
              Preview first {Math.min(previewRows.length, rowLimit)} rows
              <span className="ml-2 text-xs text-muted-foreground font-normal normal-case">
                Showing {Math.min(rowLimit, previewRows.length)} of{" "}
                {parseResult.totalRows}
              </span>
              {previewRows.length <
                (parseResult.totalRows || previewRows.length) && (
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-2"
                  onClick={loadAllRows}
                  disabled={isPreviewLoading}
                >
                  Show all {parseResult.totalRows}
                </Button>
              )}
              {previewRows.length > PREVIEW_ROW_LIMIT && (
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-2"
                  onClick={() => setRowLimit(PREVIEW_ROW_LIMIT)}
                  disabled={isPreviewLoading}
                >
                  Show first {PREVIEW_ROW_LIMIT}
                </Button>
              )}
            </div>
            <ScrollArea className="w-full rounded border">
              <div className="min-w-full overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12 text-xs text-muted-foreground">
                        #
                      </TableHead>
                      {previewHeaders.map((header) => (
                        <TableHead
                          key={header}
                          className="text-xs align-top"
                        >
                          <div className="flex flex-col gap-1">
                            <span className="font-medium text-sm text-foreground">
                              {header}
                            </span>
                            {mappings[header] && (
                              <span className="text-xs text-muted-foreground flex items-center gap-1 font-mono">
                                <ArrowRight className="h-3 w-3" />{" "}
                                {mappings[header]}
                              </span>
                            )}
                          </div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewRows.slice(0, rowLimit).map((row, idx) => {
                      const rowNumber = idx + 1;
                      return (
                        <TableRow key={idx}>
                          <TableCell className="text-xs text-muted-foreground">
                            {rowNumber}
                          </TableCell>
                          {previewHeaders.map((header) => {
                            const value = (row as Record<string, any>)[header];
                            const editedValue = localEdits[idx]?.[header];
                            const canonical = canonicalFromHeader(
                              header,
                              mappings,
                            );

                            // Check if there's an AI correction for this cell
                            const correction = corrections.find(
                              (c) =>
                                c.employee_index === idx &&
                                c.field === canonical,
                            );
                            const correctedValue = correction?.after;

                            // Priority: manual edit > AI correction > original value
                            const displayValue =
                              editedValue ?? correctedValue ?? value;
                            const hasCorrection = correction && !editedValue;

                            const isMissingName =
                              canonical === "name" &&
                              missingNameSet.has(rowNumber);
                            const isNegativePay =
                              canonical === "gross_pay" &&
                              negativePaySet.has(rowNumber);
                            const hasInvalidHours =
                              canonical === "hours_worked" &&
                              invalidHoursSet.has(rowNumber);
                            const hasMissingHourlyRate =
                              canonical === "hourly_rate" &&
                              missingHourlyRateSet.has(rowNumber);
                            const cellClasses = isMissingName
                              ? "border-l-2 border-foreground/40"
                              : isNegativePay
                                ? "border-l-2 border-foreground/30"
                                : hasInvalidHours
                                  ? "border-l-2 border-foreground/40"
                                  : hasMissingHourlyRate
                                    ? "border-l-2 border-foreground/40"
                                    : "";

                            const isEditing =
                              editMode &&
                              editingCell?.row === idx &&
                              editingCell?.field === header;

                            return (
                              <TableCell
                                key={header}
                                className={`p-0 ${cellClasses} ${
                                  editMode && !isEditing
                                    ? "cursor-pointer hover:bg-muted/30"
                                    : ""
                                }`}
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
                                          const newEdits = {
                                            ...prev,
                                          };
                                          delete newEdits[idx]?.[header];
                                          return newEdits;
                                        });
                                        setEditingCell(null);
                                      }
                                    }}
                                    className="w-full px-3 py-2 text-sm bg-background border border-foreground/40 rounded focus:outline-none focus:ring-2 focus:ring-foreground/20 font-mono"
                                  />
                                ) : (
                                  <span className="inline-block px-3 py-2 text-sm font-mono">
                                    {editedValue && editedValue !== value ? (
                                      <span className="text-foreground font-medium">
                                        {displayValue ?? ""}
                                      </span>
                                    ) : hasCorrection ? (
                                      <span className="text-foreground font-medium">
                                        {displayValue ?? ""}
                                      </span>
                                    ) : (
                                      <span
                                        className={!value ? "text-muted-foreground" : "text-foreground"}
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
            </ScrollArea>
          </div>

          <Separator />

          {/* Auto-Fix Section */}
          {hasDataIssues && shouldShowAIFix && !showAIFix && !editMode && (
            <div className="border border-border p-4 rounded-md">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Resolve data issues
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Auto-fix common issues, or edit cells manually
                    </p>
                  </div>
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
                    className="whitespace-nowrap"
                  >
                    {isFixing ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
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

          {/* Corrections Display */}
          {showAIFix && correctedData && correctedData.length > 0 && (
            <div className="space-y-4 border border-border p-5 rounded-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                  <h3 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                    Data corrections
                  </h3>
                </div>
                <Badge variant="secondary" className="text-xs font-normal">
                  {corrections.length}{" "}
                  {corrections.length === 1 ? "fix" : "fixes"}
                </Badge>
              </div>

              <ScrollArea className="w-full rounded-md border border-border bg-background">
                <div className="min-w-full overflow-x-auto">
                  <Table className="text-xs">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12 h-10 font-normal uppercase tracking-wider text-muted-foreground">Row</TableHead>
                        <TableHead className="h-10 font-normal uppercase tracking-wider text-muted-foreground">Field</TableHead>
                        <TableHead className="h-10 font-normal uppercase tracking-wider text-muted-foreground">Original</TableHead>
                        <TableHead className="h-10 font-normal uppercase tracking-wider text-muted-foreground">Corrected</TableHead>
                        <TableHead className="max-w-xs h-10 font-normal uppercase tracking-wider text-muted-foreground">Reason</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {corrections.map((correction, idx) => (
                        <TableRow key={idx} className="transition-colors">
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {correction.employee_index + 1}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-foreground">
                            {correction.field}
                          </TableCell>
                          <TableCell>
                            <span className="line-through text-muted-foreground text-xs font-mono">
                              {String(correction.before)}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span className="text-foreground font-medium font-mono text-xs">
                              {String(correction.after)}
                            </span>
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs max-w-xs truncate">
                            {correction.reason}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </ScrollArea>
            </div>
          )}

          {/* Data Issues Detail Section */}
          {hasDataIssues && (
            <div className="space-y-3 border border-border p-5 rounded-md">
              <h3 className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                Data quality summary
              </h3>
              <div className="space-y-2 text-sm text-muted-foreground">
                {(parseResult.dataIssues?.anomalies?.length ?? 0) > 0 && (
                  <div>
                    <span className="font-medium text-foreground">
                      Anomalies:
                    </span>
                    <ul className="list-disc list-inside mt-1 space-y-0.5">
                      {parseResult.dataIssues?.anomalies?.map((item, i) => (
                        <li key={i} className="text-xs">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {(parseResult.dataIssues?.missingNameRows?.length ?? 0) > 0 && (
                  <div>
                    <span className="font-medium text-foreground">
                      Missing names in rows:
                    </span>
                    <span className="ml-2 text-xs">
                      {parseResult.dataIssues?.missingNameRows?.join(", ")}
                    </span>
                  </div>
                )}
                {(parseResult.dataIssues?.negativePayRows?.length ?? 0) > 0 && (
                  <div>
                    <span className="font-medium text-foreground">
                      Negative pay in rows:
                    </span>
                    <span className="ml-2 text-xs">
                      {parseResult.dataIssues?.negativePayRows?.join(", ")}
                    </span>
                  </div>
                )}
                {(parseResult.dataIssues?.invalidHoursRows?.length ?? 0) >
                  0 && (
                  <div>
                    <span className="font-medium text-foreground">
                      Invalid hours in rows:
                    </span>
                    <span className="ml-2 text-xs">
                      {parseResult.dataIssues?.invalidHoursRows?.join(", ")}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Footer with action buttons */}
      <div className="border-t border-border px-6 py-4 flex flex-col sm:flex-row sm:justify-end gap-3 items-stretch sm:items-center">
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={isApplying || isFixing || editMode}
          className="order-2 sm:order-1"
        >
          Cancel
        </Button>

        {/* Manual edit mode buttons */}
        {editMode && (
          <>
            <Button
              variant="outline"
              onClick={handleToggleEditMode}
              disabled={isApplying}
              className="order-2 sm:order-2"
            >
              Cancel Edits
            </Button>
            <Button
              onClick={handleApplyManualEdits}
              disabled={isApplying}
              className="order-1 sm:order-3"
            >
              {isApplying ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Applying
                </>
              ) : (
                "Apply changes"
              )}
            </Button>
          </>
        )}

        {/* Show different buttons based on state */}
        {!editMode && !showAIFix && !hasSuggestedMappings && (
          <Button
            onClick={handleApplyAndContinue}
            disabled={isApplying}
            className="order-1 sm:order-3"
          >
            {isApplying ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Applying
              </>
            ) : (
              "Apply & continue"
            )}
          </Button>
        )}

        {!editMode && !showAIFix && hasSuggestedMappings && (
          <>
            <Button
              variant="outline"
              onClick={handleAutoMap}
              disabled={isApplying}
              className="order-2 sm:order-2"
            >
              Auto-map
            </Button>
            <Button
              onClick={handleApplyAndContinue}
              disabled={isApplying}
              className="order-1 sm:order-3"
            >
              {isApplying ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Applying
                </>
              ) : (
                "Apply & continue"
              )}
            </Button>
          </>
        )}

        {!editMode && showAIFix && correctedData && (
          <Button
            onClick={handleApplyAndContinue}
            disabled={isApplying}
            className="order-1 sm:order-3"
          >
            {isApplying ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Processing
              </>
            ) : (
              "Apply corrections"
            )}
          </Button>
        )}
      </div>

      {/* Fullscreen translucent loading overlay */}
      {overlayVisible && (
        <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center">
          <div className="rounded-md bg-card border border-border px-6 py-4 flex items-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            <div className="text-sm">
              <p className="font-medium text-foreground">
                {overlayMode === "fix"
                  ? "Analyzing corrections"
                  : "Preparing preview"}
              </p>
              <p className="text-xs text-muted-foreground">
                This may take a few seconds…
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

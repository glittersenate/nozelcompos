"use client";

import { useState, useEffect, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import { formatTimeRemaining } from "@/lib/utils";

interface ProgressData {
  check_id: string;
  status: "processing" | "completed";
  progress_percentage: number;
  current_phase: string;
  phase_description: string;
  employees_processed: number;
  total_employees: number;
  estimated_time_remaining_seconds: number | null;
  violations_found?: number;
  compliance_score?: number;
  risk_score?: number;
  processing_time_seconds?: number;
}

interface BatchProgressIndicatorProps {
  checkId: string;
  onComplete?: () => void;
}

export function BatchProgressIndicator({
  checkId,
  onComplete,
}: BatchProgressIndicatorProps) {
  const [progressData, setProgressData] = useState<ProgressData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"processing" | "completed">(
    "processing",
  );
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    if (status === "completed") return;

    const fetchStatus = async () => {
      try {
        const response = await fetch(`/api/v1/batch/${checkId}/progress`);
        if (!response.ok) {
          throw new Error(`Status check failed: ${response.status}`);
        }
        const data: ProgressData = await response.json();
        setProgressData(data);
        setError(null);

        if (data.status === "completed") {
          setStatus("completed");
          if (intervalRef.current) clearInterval(intervalRef.current);
          onComplete?.();
        }
      } catch (err) {
        console.error("Progress polling error:", err);
        setError(
          err instanceof Error ? err.message : "Failed to fetch progress",
        );
      }
    };

    fetchStatus();

    intervalRef.current = setInterval(fetchStatus, 2500);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [checkId, status, onComplete]);

  // Show warning if processing for more than 10 minutes
  const elapsedMs = Date.now() - startTimeRef.current;
  const isStuck = elapsedMs > 10 * 60 * 1000 && status === "processing";

  const handleRetry = () => {
    setError(null);
    setStatus("processing");
  };

  if (error && !progressData) {
    return (
      <Card>
        <CardContent className="flex items-center gap-3 py-4">
          <AlertCircle className="h-5 w-5 shrink-0 text-muted-foreground" />
          <div className="flex-1">
            <p className="text-sm font-medium text-foreground">
              Failed to load progress
            </p>
            <p className="text-xs text-muted-foreground">{error}</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleRetry}>
            <RefreshCw className="mr-1 h-3 w-3" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!progressData) {
    return (
      <Card>
        <CardContent className="flex items-center gap-3 py-4">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading progress...</p>
        </CardContent>
      </Card>
    );
  }

  if (status === "completed") {
    return (
      <Card>
        <CardContent className="flex items-center gap-3 py-4">
          <CheckCircle2 className="h-5 w-5 text-foreground" />
          <div className="flex-1">
            <p className="text-sm font-medium text-foreground">
              Analysis complete
            </p>
            <p className="text-xs text-muted-foreground">
              {progressData.total_employees} employees analyzed
              {progressData.processing_time_seconds &&
                ` in ${progressData.processing_time_seconds.toFixed(1)}s`}
            </p>
          </div>
          {progressData.compliance_score !== undefined && (
            <span className="font-mono text-sm tabular-nums">
              {progressData.compliance_score.toFixed(0)}%
            </span>
          )}
        </CardContent>
      </Card>
    );
  }

  const timeRemaining = formatTimeRemaining(
    progressData.estimated_time_remaining_seconds,
  );
  const employeesText = `${progressData.employees_processed}/${progressData.total_employees} employees`;

  return (
    <Card>
      <CardContent className="space-y-3 py-4">
        {/* Phase and status info */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
            <span className="text-sm font-medium text-foreground">
              {progressData.phase_description}
            </span>
            <span className="text-sm text-muted-foreground">
              — {employeesText}
            </span>
            {timeRemaining && (
              <span className="text-sm text-muted-foreground">
                — {timeRemaining}
              </span>
            )}
          </div>
          <Badge
            variant="outline"
            className="text-[10px] font-normal uppercase tracking-wider"
          >
            {progressData.current_phase.replace(/_/g, " ")}
          </Badge>
        </div>

        {/* Progress bar */}
        <div className="space-y-1">
          <Progress
            value={progressData.progress_percentage}
            className="h-2"
            aria-label={`Analysis progress: ${Math.round(progressData.progress_percentage)}%`}
          />
          <p className="text-right font-mono text-xs text-muted-foreground tabular-nums">
            {Math.round(progressData.progress_percentage)}%
          </p>
        </div>

        {/* Stuck warning */}
        {isStuck && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <AlertCircle className="h-3 w-3" />
            Processing is taking longer than expected. Please wait or try
            refreshing the page.
          </div>
        )}

        {/* Error during polling (with last known data) */}
        {error && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <AlertCircle className="h-3 w-3" />
            {error} — retrying...
          </div>
        )}
      </CardContent>
    </Card>
  );
}
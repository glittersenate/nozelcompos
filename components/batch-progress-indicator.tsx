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

const phaseColors: Record<string, string> = {
  initializing: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  cache_lookup: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  rules_analysis: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  ai_processing: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
  finalizing: "bg-green-500/10 text-green-600 border-green-500/20",
  completed: "bg-green-500/10 text-green-600 border-green-500/20",
};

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

    // Initial fetch
    fetchStatus();

    // Poll every 2.5 seconds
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
      <Card className="border-red-500/20">
        <CardContent className="flex items-center gap-3 py-4">
          <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-medium text-red-600">
              Failed to load progress
            </p>
            <p className="text-xs text-muted-foreground">{error}</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleRetry}>
            <RefreshCw className="h-3 w-3 mr-1" />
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
      <Card className="border-green-500/20">
        <CardContent className="flex items-center gap-3 py-4">
          <CheckCircle2 className="h-5 w-5 text-green-500" />
          <div className="flex-1">
            <p className="text-sm font-medium text-green-600">
              Analysis complete
            </p>
            <p className="text-xs text-muted-foreground">
              {progressData.total_employees} employees analyzed
              {progressData.processing_time_seconds &&
                ` in ${progressData.processing_time_seconds.toFixed(1)}s`}
            </p>
          </div>
          {progressData.compliance_score !== undefined && (
            <Badge variant="default">
              {progressData.compliance_score.toFixed(0)}% compliant
            </Badge>
          )}
        </CardContent>
      </Card>
    );
  }

  const timeRemaining = formatTimeRemaining(
    progressData.estimated_time_remaining_seconds,
  );
  const employeesText = `${progressData.employees_processed}/${progressData.total_employees} employees`;
  const phaseColor =
    phaseColors[progressData.current_phase] || phaseColors.initializing;

  return (
    <Card className="border-purple-500/20">
      <CardContent className="space-y-3 py-4">
        {/* Phase and status info */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-purple-500 flex-shrink-0" />
            <span className="text-sm font-medium">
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
          <Badge variant="outline" className={phaseColor}>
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
          <p className="text-xs text-muted-foreground text-right">
            {Math.round(progressData.progress_percentage)}%
          </p>
        </div>

        {/* Stuck warning */}
        {isStuck && (
          <div className="flex items-center gap-2 text-xs text-yellow-600">
            <AlertCircle className="h-3 w-3" />
            Processing is taking longer than expected. Please wait or try
            refreshing the page.
          </div>
        )}

        {/* Error during polling (with last known data) */}
        {error && (
          <div className="flex items-center gap-2 text-xs text-red-500">
            <AlertCircle className="h-3 w-3" />
            {error} — retrying...
          </div>
        )}
      </CardContent>
    </Card>
  );
}

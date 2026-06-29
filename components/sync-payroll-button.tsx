"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCw, Loader2 } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";

interface SyncPayrollButtonProps {
  onSyncComplete?: (data: any) => void;
  lastSyncedAt?: string | null;
}

export function SyncPayrollButton({ onSyncComplete, lastSyncedAt }: SyncPayrollButtonProps) {
  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState("");
  const [mounted, setMounted] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    setProgress(5);
    setStatusMessage("Authenticating with payroll provider...");

    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev < 20) {
          setStatusMessage("Connecting to Merge.dev secure gateway...");
          return prev + 2;
        }
        if (prev < 50) {
          setStatusMessage("Fetching payroll records and earnings statements...");
          return prev + 1.5;
        }
        if (prev < 85) {
          setStatusMessage("Running California wage and hourly compliance checks...");
          return prev + 1;
        }
        if (prev < 98) {
          setStatusMessage("Saving compliance violations and generating statistics...");
          return prev + 0.5;
        }
        return prev;
      });
    }, 150);

    try {
      const response = await fetch("/api/payroll/merge/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      clearInterval(progressInterval);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Sync failed");
      }

      const data = await response.json();
      setProgress(100);
      setStatusMessage("Sync completed!");

      toast({
        title: "Payroll Synced",
        description: `Successfully analyzed records. Found ${data.violationsCount} violations.`,
      });

      if (onSyncComplete) {
        onSyncComplete(data);
      }
    } catch (err: any) {
      clearInterval(progressInterval);
      console.error(err);
      toast({
        title: "Sync Failed",
        description: err?.message || "An error occurred during sync. Please try again.",
        variant: "destructive",
      });
      setStatusMessage("Sync failed.");
    } finally {
      setTimeout(() => {
        setSyncing(false);
        setProgress(0);
        setStatusMessage("");
      }, 1000);
    }
  };

  const formattedDate = mounted && lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : "";

  return (
    <div className="space-y-4 w-full max-w-md">
      {!syncing ? (
        <div className="flex flex-col gap-2">
          <Button onClick={handleSync} className="flex items-center gap-2 w-full sm:w-auto">
            <RefreshCw className="h-4 w-4" />
            Sync Latest Payroll
          </Button>
          {formattedDate && (
            <p className="text-xs text-muted-foreground">
              Last synced: {formattedDate}
            </p>
          )}
        </div>
      ) : (
        <div className="rounded-md border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between text-sm font-medium">
            <span className="flex items-center gap-2 text-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              {statusMessage}
            </span>
            <span className="text-muted-foreground">{Math.round(progress)}%</span>
          </div>
          <Progress value={progress} className="h-2 w-full" />
        </div>
      )}
    </div>
  );
}

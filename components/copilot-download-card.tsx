"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface DownloadFile {
  content: string;
  filename: string;
  mimeType: string;
}

interface CopilotDownloads {
  csv?: DownloadFile;
  emails?: DownloadFile;
}

interface CopilotDownloadCardProps {
  downloads: CopilotDownloads;
  onDownload?: (type: "csv" | "emails") => void;
}

function estimateSize(base64: string): string {
  const sizeInBytes = Math.floor((base64.length * 3) / 4);
  if (sizeInBytes < 1024) return `${sizeInBytes} B`;
  if (sizeInBytes < 1024 * 1024) return `${(sizeInBytes / 1024).toFixed(1)} KB`;
  return `${(sizeInBytes / (1024 * 1024)).toFixed(1)} MB`;
}

function triggerDownload(file: DownloadFile) {
  const binary = atob(file.content);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }

  const blob = new Blob([bytes], { type: file.mimeType });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(url);
}

export function CopilotDownloadCard({
  downloads,
  onDownload,
}: CopilotDownloadCardProps) {
  const { toast } = useToast();

  const handleDownload = (type: "csv" | "emails") => {
    try {
      const file = downloads[type];
      if (!file) return;
      triggerDownload(file);
      onDownload?.(type);
    } catch (error) {
      console.error("Download error:", error);
      toast({
        title: "Download failed",
        description: "Unable to download file. Please check your connection.",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="border border-green-500/30 bg-green-500/5 p-4">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wide text-green-500">
              Files Ready
            </p>
            <h4 className="text-sm font-semibold text-foreground">
              Downloads are ready
            </h4>
          </div>
          <CheckCircle2 className="h-5 w-5 text-green-500" />
        </div>

        {downloads.csv && (
          <div className="rounded-lg border border-green-500/20 bg-background/60 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-muted-foreground">
                  CSV File
                </p>
                <p className="text-sm font-medium text-foreground">
                  {downloads.csv.filename}
                </p>
                <p className="text-xs text-muted-foreground">
                  {estimateSize(downloads.csv.content)}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="border-green-500/30"
                onClick={() => handleDownload("csv")}
              >
                <Download className="mr-2 h-4 w-4" />
                Download CSV
              </Button>
            </div>
          </div>
        )}

        {downloads.emails && (
          <div className="rounded-lg border border-green-500/20 bg-background/60 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-muted-foreground">
                  Email Templates
                </p>
                <p className="text-sm font-medium text-foreground">
                  {downloads.emails.filename}
                </p>
                <p className="text-xs text-muted-foreground">
                  {estimateSize(downloads.emails.content)}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="border-green-500/30"
                onClick={() => handleDownload("emails")}
              >
                <Download className="mr-2 h-4 w-4" />
                Download Emails
              </Button>
            </div>
          </div>
        )}

        <div className="rounded-lg border border-green-500/20 bg-green-500/10 p-3">
          <p className="text-xs font-semibold text-green-600">Next Steps</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant="outline" className="border-green-500/30">
              1. Review corrections
            </Badge>
            <Badge variant="outline" className="border-green-500/30">
              2. Upload to payroll system
            </Badge>
            <Badge variant="outline" className="border-green-500/30">
              3. Send employee notifications
            </Badge>
          </div>
        </div>
      </div>
    </Card>
  );
}

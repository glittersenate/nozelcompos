"use client";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
    <Card className="p-4">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Files ready
            </p>
            <h4 className="text-sm font-medium text-foreground">
              Downloads are ready
            </h4>
          </div>
          <CheckCircle2 className="h-5 w-5 text-foreground" />
        </div>

        {downloads.csv && (
          <div className="rounded-md border border-border bg-card p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                  CSV file
                </p>
                <p className="font-mono text-sm text-foreground">
                  {downloads.csv.filename}
                </p>
                <p className="text-xs text-muted-foreground">
                  {estimateSize(downloads.csv.content)}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleDownload("csv")}
              >
                <Download className="mr-2 h-4 w-4" />
                Download CSV
              </Button>
            </div>
          </div>
        )}

        {downloads.emails && (
          <div className="rounded-md border border-border bg-card p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
                  Email templates
                </p>
                <p className="font-mono text-sm text-foreground">
                  {downloads.emails.filename}
                </p>
                <p className="text-xs text-muted-foreground">
                  {estimateSize(downloads.emails.content)}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleDownload("emails")}
              >
                <Download className="mr-2 h-4 w-4" />
                Download emails
              </Button>
            </div>
          </div>
        )}

        <div className="rounded-md border border-border bg-card p-3">
          <p className="text-xs font-normal uppercase tracking-wider text-muted-foreground">
            Next steps
          </p>
          <ol className="mt-2 space-y-1 text-sm text-foreground">
            <li>1. Review the corrections in each file</li>
            <li>2. Upload the CSV to your payroll system</li>
            <li>3. Send the employee notification emails</li>
          </ol>
        </div>
      </div>
    </Card>
  );
}
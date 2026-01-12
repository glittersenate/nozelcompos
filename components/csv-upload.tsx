"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useDropzone } from "react-dropzone";
import { Upload, FileText, CheckCircle, AlertCircle, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { parseCSV } from "@/lib/csv-parser";
import { cn } from "@/lib/utils";

interface CSVUploadProps {
  disabled?: boolean;
  className?: string;
}

type UploadState =
  | "idle"
  | "validating"
  | "uploading"
  | "analyzing"
  | "success"
  | "error";

type AnalysisStep =
  | "fetching_laws"
  | "analyzing_violations"
  | "generating_report";

export function CSVUpload({ disabled = false, className }: CSVUploadProps) {
  const router = useRouter();
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");
  const [fileSize, setFileSize] = useState<number>(0);
  const [analysisStep, setAnalysisStep] =
    useState<AnalysisStep>("fetching_laws");

  const resetUpload = useCallback(() => {
    setUploadState("idle");
    setUploadProgress(0);
    setErrorMessage("");
    setFileName("");
    setFileSize(0);
    setAnalysisStep("fetching_laws");
  }, []);

  const handleFileDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (disabled) return;

      const file = acceptedFiles[0];
      if (!file) return;

      setFileName(file.name);
      setFileSize(file.size);
      setUploadState("validating");
      setErrorMessage("");

      // Validate CSV structure
      try {
        const result = await parseCSV(file);

        if (!result.success) {
          setUploadState("error");
          setErrorMessage(result.errors.join(". "));
          return;
        }

        // Upload to server
        setUploadState("uploading");
        const formData = new FormData();
        formData.append("file", file);

        const xhr = new XMLHttpRequest();

        xhr.upload.addEventListener("progress", (e) => {
          if (e.lengthComputable) {
            const percentComplete = Math.round((e.loaded / e.total) * 100);
            setUploadProgress(percentComplete);
          }
        });

        xhr.addEventListener("load", () => {
          if (xhr.status === 200) {
            const response = JSON.parse(xhr.responseText);
            // Immediately transition to analyzing state
            setUploadState("analyzing");
            setAnalysisStep("fetching_laws");

            // Simulate analysis steps
            const steps: AnalysisStep[] = [
              "fetching_laws",
              "analyzing_violations",
              "generating_report",
            ];
            let stepIndex = 0;

            const stepInterval = setInterval(() => {
              stepIndex++;
              if (stepIndex < steps.length) {
                setAnalysisStep(steps[stepIndex]);
              } else {
                clearInterval(stepInterval);
                setTimeout(() => {
                  router.push(`/dashboard/results/${response.checkId}`);
                }, 1500);
              }
            }, 2000);
          } else {
            const errorResponse = JSON.parse(xhr.responseText);
            setUploadState("error");
            setErrorMessage(
              errorResponse.error || "Upload failed. Please try again."
            );
          }
        });

        xhr.addEventListener("error", () => {
          setUploadState("error");
          setErrorMessage(
            "Network error. Please check your connection and try again."
          );
        });

        xhr.open("POST", "/api/upload");
        xhr.send(formData);
      } catch (error) {
        setUploadState("error");
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to process CSV file"
        );
      }
    },
    [disabled, router]
  );

  const onDropRejected = useCallback((fileRejections: any[]) => {
    if (fileRejections.length > 0) {
      const rejection = fileRejections[0];
      const error = rejection.errors[0];

      if (error.code === "file-too-large") {
        setErrorMessage("File size exceeds 10MB limit");
      } else if (error.code === "file-invalid-type") {
        setErrorMessage("Only CSV files are accepted");
      } else {
        setErrorMessage(error.message);
      }
      setUploadState("error");
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleFileDrop,
    onDropRejected,
    accept: { "text/csv": [".csv"] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024, // 10MB
    disabled,
  });

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
  };

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardContent className="p-6">
        {uploadState === "idle" && (
          <div
            {...getRootProps()}
            className={cn(
              "flex min-h-[200px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-12 text-center transition-colors",
              isDragActive
                ? "border-purple-500 bg-purple-500/10"
                : "border-border hover:border-purple-500/50 hover:bg-accent/50",
              disabled && "cursor-not-allowed opacity-50"
            )}
          >
            <input {...getInputProps()} />
            <Upload
              className={cn(
                "mb-4 h-12 w-12",
                isDragActive ? "text-purple-400" : "text-muted-foreground"
              )}
            />
            <h3 className="mb-2 text-lg font-semibold">
              {isDragActive ? "Drop file here" : "Upload Payroll CSV"}
            </h3>
            <p className="text-sm text-muted-foreground">
              Drag & drop or click to browse
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              CSV files only • Max 10MB
            </p>
          </div>
        )}

        {uploadState === "validating" && (
          <div className="flex min-h-[200px] flex-col items-center justify-center space-y-4">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-purple-500 border-t-transparent" />
            <p className="text-sm text-muted-foreground">
              Validating CSV structure...
            </p>
          </div>
        )}

        {uploadState === "uploading" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <FileText className="h-8 w-8 text-purple-400" />
              <div className="flex-1">
                <p className="font-medium">{fileName}</p>
                <Badge variant="outline" className="mt-1">
                  {formatFileSize(fileSize)}
                </Badge>
              </div>
            </div>
            <div className="space-y-2">
              <Progress value={uploadProgress} className="h-2" />
              <p className="text-center text-sm text-muted-foreground">
                {uploadProgress === 100
                  ? "Processing..."
                  : `Uploading... ${uploadProgress}%`}
              </p>
            </div>
          </div>
        )}

        {uploadState === "analyzing" && (
          <div className="flex min-h-[200px] flex-col items-center justify-center space-y-6">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-purple-500 border-t-transparent" />

            <div className="text-center space-y-3">
              {analysisStep === "fetching_laws" && (
                <p className="text-sm font-medium">Fetching labor laws (CA)</p>
              )}
              {analysisStep === "analyzing_violations" && (
                <p className="text-sm font-medium">Analyzing payroll data</p>
              )}
              {analysisStep === "generating_report" && (
                <p className="text-sm font-medium">
                  Generating compliance report
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                This may take a moment...
              </p>
            </div>
          </div>
        )}

        {uploadState === "success" && (
          <div className="flex min-h-[200px] flex-col items-center justify-center space-y-4">
            <div className="rounded-full bg-green-500/10 p-4">
              <CheckCircle className="h-12 w-12 text-green-500" />
            </div>
            <div className="text-center">
              <h3 className="text-lg font-semibold">Upload Complete!</h3>
              <p className="mt-1 text-sm text-muted-foreground">{fileName}</p>
            </div>
            <Button onClick={resetUpload} variant="outline" size="sm">
              Upload Another
            </Button>
          </div>
        )}

        {uploadState === "error" && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4">
              <AlertCircle className="h-5 w-5 flex-shrink-0 text-destructive" />
              <div className="flex-1">
                <h4 className="font-semibold text-destructive">
                  Upload Failed
                </h4>
                <p className="mt-1 text-sm text-destructive/90">
                  {errorMessage}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={resetUpload}
                className="h-6 w-6"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <Button onClick={resetUpload} variant="outline" className="w-full">
              Try Again
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

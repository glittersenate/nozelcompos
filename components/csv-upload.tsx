"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useDropzone } from "react-dropzone";
import { Upload, FileText, CheckCircle, AlertCircle, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { parseCSV, type ParsedCSVResult } from "@/lib/csv-parser";
import { CSVMappingPreview } from "@/components/csv-mapping-preview";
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
  const [files, setFiles] = useState<File[]>([]);
  const [fileSize, setFileSize] = useState<number>(0);
  const [analysisStep, setAnalysisStep] =
    useState<AnalysisStep>("fetching_laws");
  const [batchProgress, setBatchProgress] = useState<Map<string, number>>(
    new Map(),
  );
  const [completedFiles, setCompletedFiles] = useState(0);
  const [showMappingPreview, setShowMappingPreview] = useState(false);
  const [currentParseResult, setCurrentParseResult] =
    useState<ParsedCSVResult | null>(null);
  const [currentFile, setCurrentFile] = useState<File | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);

  const resetUpload = useCallback(() => {
    setUploadState("idle");
    setUploadProgress(0);
    setErrorMessage("");
    setFiles([]);
    setFileSize(0);
    setAnalysisStep("fetching_laws");
    setBatchProgress(new Map());
    setCompletedFiles(0);
    setShowMappingPreview(false);
    setCurrentParseResult(null);
    setCurrentFile(null);
    setPreviewId(null);
  }, []);

  const removeFile = useCallback((index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleFileDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (disabled) return;

      setFiles(acceptedFiles);
      const totalSize = acceptedFiles.reduce((sum, f) => sum + f.size, 0);
      setFileSize(totalSize);
      setErrorMessage("");

      // Validate all files first
      try {
        for (const file of acceptedFiles) {
          const result = await parseCSV(file);

          // If validation fails but we have suggestions or data issues, open mapping preview instead of hard error.
          const hasSuggestions =
            Object.keys(result.suggestedMappings ?? {}).length > 0;
          const hasMappingWarnings = result.warnings?.some(
            (w) => w.includes("mapping") || w.includes("column"),
          );
          const hasDataIssues =
            (result.dataIssues?.missingNameRows?.length ?? 0) > 0 ||
            (result.dataIssues?.negativePayRows?.length ?? 0) > 0 ||
            (result.dataIssues?.invalidHoursRows?.length ?? 0) > 0 ||
            (result.dataIssues?.anomalies?.length ?? 0) > 0;

          if (
            !result.success &&
            (hasSuggestions || hasMappingWarnings || hasDataIssues)
          ) {
            if (acceptedFiles.length > 1) {
              setUploadState("error");
              setErrorMessage(
                "Mapping preview is only supported for single-file uploads. Upload one file at a time to resolve column mappings.",
              );
              return;
            }
            setCurrentParseResult(result);
            setCurrentFile(file);

            // Create temp upload for the preview so we have a previewId
            try {
              const formData = new FormData();
              formData.append("file", file);
              const uploadResponse = await fetch("/api/upload", {
                method: "POST",
                body: formData,
              });

              if (uploadResponse.ok) {
                const uploadData = await uploadResponse.json();
                if (uploadData.previewId) {
                  console.log(
                    "Created temp upload with previewId:",
                    uploadData.previewId,
                  );
                  setPreviewId(uploadData.previewId);
                }
              }
            } catch (err) {
              console.error("Error creating temp upload:", err);
            }

            setShowMappingPreview(true);
            return;
          }

          // If successful but has warnings or data issues, show preview for confirmation
          const hasWarnings = (result.warnings?.length ?? 0) > 0;

          if (result.success && (hasWarnings || hasDataIssues)) {
            setCurrentParseResult(result);
            setCurrentFile(file);

            // Create temp upload for the preview so we have a previewId
            try {
              const formData = new FormData();
              formData.append("file", file);
              const uploadResponse = await fetch("/api/upload", {
                method: "POST",
                body: formData,
              });

              if (uploadResponse.ok) {
                const uploadData = await uploadResponse.json();
                if (uploadData.previewId) {
                  console.log(
                    "Created temp upload with previewId:",
                    uploadData.previewId,
                  );
                  setPreviewId(uploadData.previewId);
                }
              }
            } catch (err) {
              console.error("Error creating temp upload:", err);
            }

            setShowMappingPreview(true);
            return;
          }

          // Hard error if no suggestions available
          if (!result.success) {
            setUploadState("error");
            setErrorMessage(`${file.name}: ${result.errors.join(". ")}`);
            return;
          }
        }

        // Return to idle state to show upload buttons after successful validation
        setUploadState("idle");
      } catch (error) {
        setUploadState("error");
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to validate files",
        );
      }
    },
    [disabled],
  );

  const handleUpload = useCallback(async () => {
    if (files.length === 0) return;

    const formData = new FormData();

    // For single file: use "file" key
    // For batch: use "files" key (multiple appends with same key)
    if (files.length === 1) {
      formData.append("file", files[0]);
    } else {
      files.forEach((file) => {
        formData.append("files", file);
      });
    }

    setUploadState("uploading");
    setCompletedFiles(0);
    setBatchProgress(new Map());
    setUploadProgress(0);

    const isBatch = files.length > 1;

    try {
      const endpoint = isBatch ? "/api/upload-batch" : "/api/upload";

      const xhr = new XMLHttpRequest();

      xhr.upload.addEventListener("progress", (e) => {
        if (e.lengthComputable) {
          const percentComplete = Math.round((e.loaded / e.total) * 100);
          setUploadProgress(percentComplete);
        }
      });

      xhr.addEventListener("load", () => {
        if (xhr.status === 200 || xhr.status === 202) {
          const response = JSON.parse(xhr.responseText);
          console.log("Upload response:", response);

          // Handle requiresCorrection response - show mapping preview for AI fix
          if (response.requiresCorrection && response.previewId) {
            console.log("Setting previewId to:", response.previewId);
            setUploadState("idle");
            setPreviewId(response.previewId);
            // Store the data for the correction workflow
            setCurrentParseResult({
              success: false,
              data: response.parsedData || [],
              errors: [],
              totalRows: response.parsedData?.length || 0,
              warnings: response.message ? [response.message] : [],
              dataIssues: response.dataIssues,
              suggestedMappings: response.suggestedMappings || {},
            });
            setCurrentFile(files[0] || null);
            // Show mapping preview to allow AI corrections
            setShowMappingPreview(true);
            return;
          }

          // Update batch progress for all uploaded files
          if (isBatch && response.results) {
            const newProgress = new Map(batchProgress);
            let completedCount = 0;

            response.results.forEach((result: any) => {
              newProgress.set(result.fileName, 100);
              if (result.success) completedCount++;
            });

            setBatchProgress(newProgress);
            setCompletedFiles(completedCount);
          }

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
                if (isBatch) {
                  router.push(`/dashboard/results/batch/${response.batchId}`);
                } else {
                  router.push(`/dashboard/results/${response.checkId}`);
                }
              }, 1500);
            }
          }, 2000);
        } else {
          const errorResponse = JSON.parse(xhr.responseText);
          setUploadState("error");
          setErrorMessage(
            errorResponse.error || "Upload failed. Please try again.",
          );
        }
      });

      xhr.addEventListener("error", () => {
        setUploadState("error");
        setErrorMessage(
          "Network error. Please check your connection and try again.",
        );
      });

      xhr.open("POST", isBatch ? "/api/upload-batch" : "/api/upload");
      xhr.send(formData);
    } catch (error) {
      setUploadState("error");
      setErrorMessage(
        error instanceof Error ? error.message : "Failed to upload files",
      );
    }
  }, [files, router, batchProgress]);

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
    maxFiles: 10,
    maxSize: 10 * 1024 * 1024, // 10MB
    disabled: disabled || uploadState !== "idle",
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
        {uploadState === "idle" && files.length === 0 && (
          <div
            {...getRootProps()}
            className={cn(
              "flex min-h-[200px] cursor-pointer flex-col items-center justify-center rounded-md border border-dashed p-12 text-center transition-colors",
              isDragActive
                ? "border-foreground bg-accent"
                : "border-border hover:border-foreground/40 hover:bg-accent/40",
              disabled && "cursor-not-allowed opacity-50",
            )}
          >
            <input {...getInputProps()} />
            <Upload
              className={cn(
                "mb-4 h-8 w-8",
                isDragActive ? "text-foreground" : "text-muted-foreground",
              )}
            />
            <h3 className="mb-2 text-base font-medium">
              {isDragActive ? "Drop files here" : "Upload payroll CSVs"}
            </h3>
            <p className="text-sm text-muted-foreground">
              Drag & drop or click to browse
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              CSV files only · up to 10 files · 10MB each
            </p>
          </div>
        )}

        {uploadState === "idle" && files.length > 0 && (
          <div className="space-y-4">
            <div className="space-y-3">
              {files.map((file, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between border border-border p-3 rounded-md bg-card"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="font-mono text-sm">{file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatFileSize(file.size)}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeFile(index)}
                    className="h-6 w-6"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex gap-3">
              <Button onClick={handleUpload} className="flex-1">
                Upload {files.length > 1 ? `${files.length} files` : "file"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setFiles([]);
                  setErrorMessage("");
                }}
                className="flex-1"
              >
                Clear
              </Button>
            </div>
          </div>
        )}

        {uploadState === "uploading" && files.length === 1 && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <FileText className="h-5 w-5 text-muted-foreground" />
              <div className="flex-1">
                <p className="font-mono text-sm">{files[0].name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(files[0].size)}
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <Progress value={uploadProgress} className="h-2" />
              <p className="text-center font-mono text-sm text-muted-foreground tabular-nums">
                {uploadProgress === 100
                  ? "Processing…"
                  : `Uploading · ${uploadProgress}%`}
              </p>
            </div>
          </div>
        )}

        {uploadState === "uploading" && files.length > 1 && (
          <div className="space-y-4">
            <div className="space-y-3">
              <p className="font-mono text-sm text-muted-foreground">
                {completedFiles}/{files.length} files uploaded
              </p>
              {files.map((file, index) => (
                <div key={index} className="flex items-center gap-3">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <div className="flex-1">
                    <p className="font-mono text-sm">{file.name}</p>
                    <Progress
                      value={batchProgress.get(file.name) || 0}
                      className="mt-1 h-1"
                    />
                  </div>
                  {batchProgress.get(file.name) === 100 && (
                    <CheckCircle className="h-4 w-4 text-foreground" />
                  )}
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <Progress value={uploadProgress} className="h-2" />
              <p className="text-center font-mono text-sm text-muted-foreground tabular-nums">
                Overall · {uploadProgress}%
              </p>
            </div>
          </div>
        )}

        {uploadState === "analyzing" && (
          <div className="flex min-h-[200px] flex-col items-center justify-center space-y-6">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-foreground border-t-transparent" />

            <div className="space-y-3 text-center">
              {analysisStep === "fetching_laws" && (
                <>
                  <p className="text-sm font-medium text-foreground">
                    Loading California compliance rules
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Pulling the current Labor Code and Wage Orders.
                  </p>
                </>
              )}
              {analysisStep === "analyzing_violations" && (
                <>
                  <p className="text-sm font-medium text-foreground">
                    Checking wage and hour patterns
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Overtime, minimum wage, meal and rest premiums, and more.
                  </p>
                </>
              )}
              {analysisStep === "generating_report" && (
                <>
                  <p className="text-sm font-medium text-foreground">
                    Generating your compliance report
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Calculating penalties, citations, and suggested fixes.
                  </p>
                </>
              )}
              <p className="mt-4 text-xs text-muted-foreground">
                This may take a moment. Please don't close this tab.
              </p>
            </div>
          </div>
        )}

        {uploadState === "success" && (
          <div className="flex min-h-[200px] flex-col items-center justify-center space-y-4">
            <div className="rounded-full border border-border p-4">
              <CheckCircle className="h-8 w-8 text-foreground" />
            </div>
            <div className="text-center">
              <h3 className="text-base font-medium text-foreground">
                Upload complete
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {files.length > 1
                  ? `${files.length} files`
                  : files[0]?.name || "File"}
              </p>
            </div>
            <Button onClick={resetUpload} variant="outline" size="sm">
              Upload another
            </Button>
          </div>
        )}

        {uploadState === "error" && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 border border-border p-4 rounded-md">
              <AlertCircle className="h-5 w-5 shrink-0 text-muted-foreground" />
              <div className="flex-1">
                <h4 className="font-medium text-foreground">Upload failed</h4>
                <p className="mt-1 text-sm text-muted-foreground">
                  {errorMessage}
                </p>
                {errorMessage.includes("Missing required columns") && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Your CSV might have different column names. Try uploading
                    again to see mapping suggestions.
                  </p>
                )}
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
              Try again
            </Button>
          </div>
        )}

        {/* CSV Mapping Preview Modal */}
        {showMappingPreview && currentParseResult && currentFile && (
          <CSVMappingPreview
            file={currentFile}
            parseResult={currentParseResult}
            previewId={previewId}
            onMappingsApplied={async (
              data: File | any[],
              uploadPreviewId?: string | null,
            ) => {
              setShowMappingPreview(false);

              // Check if data is an EmployeeRecord array (AI corrected) or File (remapped)
              const isEmployeeArray = Array.isArray(data);

              if (isEmployeeArray) {
                // Send corrected data to confirm-upload API with previewId
                console.log(
                  "Received uploadPreviewId:",
                  uploadPreviewId,
                  "State previewId:",
                  previewId,
                );
                setUploadState("uploading");
                setUploadProgress(50);
                setErrorMessage("");

                try {
                  const finalPreviewId = uploadPreviewId || previewId;
                  console.log("Sending to API - previewId:", finalPreviewId);
                  const response = await fetch("/api/csv/confirm-upload", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      previewId: finalPreviewId,
                      correctedData: data,
                    }),
                  });

                  const result = await response.json();

                  if (!response.ok || !result.success) {
                    throw new Error(
                      result.error || "Upload confirmation failed",
                    );
                  }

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
                        router.push(`/dashboard/results/${result.checkId}`);
                      }, 1500);
                    }
                  }, 2000);
                } catch (error) {
                  setUploadState("error");
                  setErrorMessage(
                    error instanceof Error
                      ? error.message
                      : "Failed to confirm upload",
                  );
                }
              } else {
                // File - revalidate remapped file (existing logic)
                const newResult = await parseCSV(data);
                if (newResult.success) {
                  setFiles([data]);
                  setUploadState("idle");
                  setErrorMessage("");
                  // Trigger upload
                  setTimeout(() => {
                    const uploadEvent = new CustomEvent("triggerUpload");
                    window.dispatchEvent(uploadEvent);
                  }, 0);
                } else {
                  setUploadState("error");
                  setErrorMessage(
                    `Still invalid: ${newResult.errors.join(". ")}`,
                  );
                }
              }
            }}
            onCancel={() => {
              setShowMappingPreview(false);
              setUploadState("error");
              setErrorMessage(currentParseResult.errors.join(". "));
            }}
          />
        )}
      </CardContent>
    </Card>
  );
}

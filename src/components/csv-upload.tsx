"use client";

import { useState, useCallback, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useDropzone } from "react-dropzone";
import { Upload, FileText, AlertCircle, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { parseCSV, type ParsedCSVResult } from "@/lib/csv-parser";
import { CSVMappingPreview } from "@/components/csv-mapping-preview";
import { cn } from "@/lib/utils";

interface CSVUploadProps {
  disabled?: boolean;
  className?: string;
}

type UploadState =
  | "ready"
  | "preparing"
  | "uploading"
  | "analyzing"
  | "error";

type AnalysisStep =
  | "fetching_laws"
  | "analyzing_violations"
  | "generating_report";

export function CSVUpload({ disabled = false, className }: CSVUploadProps) {
  const router = useRouter();
  const [uploadState, setUploadState] = useState<UploadState>("ready");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [files, setFiles] = useState<File[]>([]);
  const [analysisStep, setAnalysisStep] =
    useState<AnalysisStep>("fetching_laws");
  const [showMappingPreview, setShowMappingPreview] = useState(false);
  const [currentParseResult, setCurrentParseResult] =
    useState<ParsedCSVResult | null>(null);
  const [currentFile, setCurrentFile] = useState<File | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);

  const isProcessing =
    uploadState === "preparing" ||
    uploadState === "uploading" ||
    uploadState === "analyzing";

  useEffect(() => {
    if (isProcessing) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isProcessing]);

  const resetUpload = useCallback(() => {
    setUploadState("ready");
    setErrorMessage("");
    setFiles([]);
    setAnalysisStep("fetching_laws");
    setShowMappingPreview(false);
    setCurrentParseResult(null);
    setCurrentFile(null);
    setPreviewId(null);
  }, []);

  const removeFile = useCallback((index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleFileDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (disabled) return;

      setFiles(acceptedFiles);
      setErrorMessage("");
      setUploadState("ready");
    },
    [disabled],
  );

  const handleRunUpload = useCallback(async () => {
    if (files.length === 0) return;

    setUploadState("preparing");
    setErrorMessage("");

    try {
      for (const file of files) {
        const result = await parseCSV(file);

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
          if (files.length > 1) {
            setUploadState("ready");
            setErrorMessage(
              "Mapping preview is only supported for single-file uploads. Upload one file at a time to resolve column mappings.",
            );
            return;
          }
          setCurrentParseResult(result);
          setCurrentFile(file);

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
                setPreviewId(uploadData.previewId);
              }
            }
          } catch (err) {
            console.error("Error creating temp upload:", err);
          }

          setShowMappingPreview(true);
          setUploadState("ready");
          return;
        }

        const hasWarnings = (result.warnings?.length ?? 0) > 0;

        if (result.success && (hasWarnings || hasDataIssues)) {
          setCurrentParseResult(result);
          setCurrentFile(file);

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
                setPreviewId(uploadData.previewId);
              }
            }
          } catch (err) {
            console.error("Error creating temp upload:", err);
          }

          setShowMappingPreview(true);
          setUploadState("ready");
          return;
        }

        if (!result.success) {
          setUploadState("ready");
          setErrorMessage(`${file.name}: ${result.errors.join(". ")}`);
          return;
        }

        // Clean file — POST to /api/upload to actually run the engine
        const formData = new FormData();
        formData.append("file", file);

        const uploadResponse = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        if (!uploadResponse.ok) {
          const errorBody = await uploadResponse.json().catch(() => null);
          setUploadState("ready");
          setErrorMessage(
            errorBody?.error || "Upload failed. Please try again.",
          );
          return;
        }

        const uploadData = await uploadResponse.json();

        if (uploadData.requiresCorrection && uploadData.previewId) {
          // Server detected issues even though client parse passed — open preview
          setUploadState("ready");
          setPreviewId(uploadData.previewId);
          setCurrentParseResult({
            success: false,
            data: uploadData.parsedData || [],
            errors: [],
            totalRows: uploadData.parsedData?.length || 0,
            warnings: uploadData.message ? [uploadData.message] : [],
            dataIssues: uploadData.dataIssues,
            suggestedMappings: uploadData.suggestedMappings || {},
          });
          setCurrentFile(file);
          setShowMappingPreview(true);
          return;
        }

        if (uploadData.success && uploadData.checkId) {
          setUploadState("analyzing");
          setAnalysisStep("fetching_laws");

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
              router.push(`/dashboard/results/${uploadData.checkId}`);
            }
          }, 2000);
          return;
        }
      }

      setUploadState("ready");
    } catch (error) {
      setUploadState("ready");
      setErrorMessage(
        error instanceof Error ? error.message : "Failed to validate files",
      );
    }
  }, [files, router]);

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
    disabled: disabled || uploadState !== "ready",
  });

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
  };

  const processingLabel =
    uploadState === "preparing"
      ? "Preparing your India payroll check…"
      : uploadState === "uploading"
        ? "Finalizing your check…"
        : "Checking PF, ESI, TDS, gratuity, and minimum wages…";

  return (
    <>
      <Card className={cn("overflow-hidden", className)}>
        <CardContent className="p-6">
          {uploadState === "ready" && files.length === 0 && (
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

          {uploadState === "ready" && files.length > 0 && (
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
                <Button onClick={handleRunUpload} className="flex-1">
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
        </CardContent>
      </Card>

      {isProcessing && (
        <div
          role="status"
          aria-label="Processing your upload"
          className="fixed inset-0 top-0 bottom-0 left-0 right-0 z-[999999] flex flex-col items-center justify-center bg-black w-full h-full overflow-hidden touch-none"
        >
          <div className="animate-spin-slow">
            <Image
              src="/logo.png"
              alt=""
              width={56}
              height={56}
              priority
              className="h-14 w-14 saturate-0 opacity-90"
            />
          </div>
          <p className="mt-6 text-sm text-muted-foreground font-medium">
            {processingLabel}
          </p>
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
            userReviewedFields?: Array<{ rowIndex: number; field: string }>,
          ) => {
            setShowMappingPreview(false);

            const isEmployeeArray = Array.isArray(data);

            if (isEmployeeArray) {
              const finalPreviewId = uploadPreviewId || previewId;
              setUploadState("uploading");
              setErrorMessage("");

              try {
                const response = await fetch("/api/csv/confirm-upload", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    previewId: finalPreviewId,
                    correctedData: data,
                    userReviewedFields,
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
                    router.push(`/dashboard/results/${result.checkId}`);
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
              // Close the preview modal first to prevent it showing up again
              setShowMappingPreview(false);
              // Trigger upload and execution of the remapped file immediately
              setUploadState("uploading");
              setErrorMessage("");
              try {
                const formData = new FormData();
                formData.append("file", data);
                const uploadResponse = await fetch("/api/upload?ignoreCorrectionSession=true", {
                  method: "POST",
                  body: formData,
                });

                if (!uploadResponse.ok) {
                  const errorBody = await uploadResponse.json().catch(() => null);
                  throw new Error(errorBody?.error || "Failed to upload remapped CSV");
                }

                const uploadData = await uploadResponse.json();

                if (uploadData.requiresCorrection && uploadData.previewId) {
                  // If it still requires corrections, reopen with the new parsed content
                  setUploadState("ready");
                  setPreviewId(uploadData.previewId);
                  setCurrentParseResult({
                    success: false,
                    data: uploadData.parsedData || [],
                    errors: [],
                    totalRows: uploadData.parsedData?.length || 0,
                    warnings: uploadData.message ? [uploadData.message] : [],
                    dataIssues: uploadData.dataIssues,
                    suggestedMappings: uploadData.suggestedMappings || {},
                  });
                  setCurrentFile(data);
                  setShowMappingPreview(true);
                  return;
                }

                if (uploadData.success && uploadData.checkId) {
                  setUploadState("analyzing");
                  setAnalysisStep("fetching_laws");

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
                      router.push(`/dashboard/results/${uploadData.checkId}`);
                    }
                  }, 2000);
                  return;
                }
                setUploadState("ready");
              } catch (err) {
                setUploadState("error");
                setErrorMessage(err instanceof Error ? err.message : "Failed to run remapped file");
              }
            }
          }}
          onCancel={() => {
            setShowMappingPreview(false);
            setUploadState("ready");
            setErrorMessage("");
          }}
        />
      )}
    </>
  );
}

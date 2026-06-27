"use client";

import { useState } from "react";
import type { ComplianceCheck } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Download, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ExportPDFButtonProps {
  check: ComplianceCheck;
}

/**
 * V2 Export PDF — server-rendered.
 *
 * The PDF itself is rendered on the server at `/api/export-pdf/[id]`
 * using @react-pdf/renderer + bundled Inter Tight + JetBrains Mono
 * TTFs. This component is a thin trigger: it opens the URL, which
 * the browser downloads as application/pdf. No PDF library ships
 * to the client.
 *
 * We show a brief "Rendering…" state to give the server a moment
 * to compose the PDF (typically 100–300ms for a real report). If
 * the request fails, the state resets and the user can try again.
 */
export function ExportPDFButton({ check }: ExportPDFButtonProps) {
  const [isRendering, setIsRendering] = useState(false);
  const { toast } = useToast();

  const handleExportPDF = async () => {
    if (isRendering) return;
    setIsRendering(true);
    try {
      const url = `/api/export-pdf/${check.id}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error("Failed to render PDF");
      }
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = `nozel-compliance-report-${check.id}.pdf`;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error(err);
      toast({
        title: "Export failed",
        description: "Failed to generate the compliance report PDF. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsRendering(false);
    }
  };

  return (
    <Button
      onClick={handleExportPDF}
      size="lg"
      className="gap-2"
      disabled={isRendering}
    >
      {isRendering ? (
        <Loader2 
          className="h-4 w-4" 
          style={{
            animation: "spin 1s linear infinite"
          }}
        />
      ) : (
        <Download className="h-4 w-4" />
      )}
      {isRendering ? "Rendering…" : "Export PDF report"}
    </Button>
  );
}

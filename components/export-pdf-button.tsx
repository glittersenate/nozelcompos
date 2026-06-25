"use client";

import { useState } from "react";
import type { ComplianceCheck } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Download, Loader2 } from "lucide-react";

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

  const handleExportPDF = () => {
    if (isRendering) return;
    setIsRendering(true);
    try {
      const url = `/api/export-pdf/${check.id}`;
      // Use a hidden anchor click — opens the browser's native
      // download UI without leaving the page.
      const a = document.createElement("a");
      a.href = url;
      a.download = `nozel-compliance-report-${check.id}.pdf`;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } finally {
      // Reset after a short delay so the spinner shows for ~1s
      // even on fast renders. Otherwise the button would flicker
      // between "Rendering…" and idle too quickly to read.
      setTimeout(() => setIsRendering(false), 1200);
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
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Download className="h-4 w-4" />
      )}
      {isRendering ? "Rendering…" : "Export PDF report"}
    </Button>
  );
}

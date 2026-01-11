"use client";

import type { ComplianceCheck, Violation, User } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { generateComplianceReport } from "@/lib/pdf-export";

interface ExportPDFButtonProps {
  check: ComplianceCheck;
  violations: Violation[];
  user: User;
}

export function ExportPDFButton({
  check,
  violations,
  user,
}: ExportPDFButtonProps) {
  const handleExportPDF = () => {
    generateComplianceReport(check, violations, user);
  };

  return (
    <Button onClick={handleExportPDF} size="lg" className="gap-2">
      <Download className="h-4 w-4" />
      Export PDF Report
    </Button>
  );
}

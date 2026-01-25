import type { ComplianceCheck, Violation, User } from "@/types/database";
import { jsPDF } from "jspdf";

export function generateComplianceReport(
  check: ComplianceCheck,
  violations: Violation[],
  user: User,
): void {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let yPosition = margin;

  // Set colors
  const purpleColor: [number, number, number] = [139, 92, 246]; // #8b5cf6
  const goldColor: [number, number, number] = [250, 204, 21]; // #facc15
  const textColor: [number, number, number] = [30, 41, 59]; // #1e293b - dark text
  const bgColor: [number, number, number] = [15, 23, 42]; // #0f172a

  const getRiskScoreColor = (
    score: number | null,
  ): [number, number, number] => {
    if (score === null || score === undefined) return [148, 163, 184]; // slate-400
    if (score <= 30) return [34, 197, 94]; // green-500
    if (score <= 70) return [234, 179, 8]; // yellow-500
    return [239, 68, 68]; // red-500
  };

  const getRiskLevelText = (score: number | null): string => {
    if (score === null || score === undefined) return "Pending";
    if (score <= 30) return "Low Risk";
    if (score <= 70) return "Moderate Risk";
    return "High Risk";
  };

  const getRiskInterpretation = (score: number | null): string => {
    if (score === null || score === undefined)
      return "Risk score calculation in progress.";
    if (score <= 30)
      return "Your compliance is strong. Continue monitoring for best practices.";
    if (score <= 70)
      return "Moderate compliance issues detected. Address highlighted violations to improve.";
    return "High risk of non-compliance. Immediate action on critical violations recommended.";
  };

  // Helper function to add spacing
  const addSpacing = (space: number = 10) => {
    yPosition += space;
  };

  // Helper function to check page break
  const checkPageBreak = (space: number = 10) => {
    if (yPosition + space > pageHeight - margin) {
      doc.addPage();
      yPosition = margin;
    }
  };

  // Header: Nozel Logo and Title
  doc.setTextColor(purpleColor[0], purpleColor[1], purpleColor[2]);
  doc.setFontSize(24);
  doc.setFont("helvetica", "bold");
  doc.text("Nozel", margin, yPosition);
  yPosition += 8;

  doc.setTextColor(textColor[0], textColor[1], textColor[2]);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("AI Payroll Compliance Report", margin, yPosition);
  yPosition += 8;

  // Date and user info
  const reportDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  doc.setFontSize(9);
  doc.text(`Date: ${reportDate}`, margin, yPosition);
  yPosition += 5;
  doc.text(`User: ${user.email || "Unknown"}`, margin, yPosition);
  yPosition += 8;

  // Divider
  doc.setDrawColor(goldColor[0], goldColor[1], goldColor[2]);
  doc.line(margin, yPosition, pageWidth - margin, yPosition);
  addSpacing(10);

  // Compliance Risk Score Section
  checkPageBreak(40);
  const riskLevel = getRiskLevelText(check.risk_score);
  const riskInterpretation = getRiskInterpretation(check.risk_score);

  doc.setTextColor(purpleColor[0], purpleColor[1], purpleColor[2]);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("Compliance Risk Score", margin, yPosition);
  yPosition += 6;

  // Risk score number in purple
  doc.setTextColor(purpleColor[0], purpleColor[1], purpleColor[2]);
  doc.setFontSize(28);
  doc.setFont("helvetica", "bold");
  doc.text(
    check.risk_score !== null && check.risk_score !== undefined
      ? `${Math.round(check.risk_score)}`
      : "--",
    margin,
    yPosition + 4,
  );
  yPosition += 12;

  doc.setTextColor(textColor[0], textColor[1], textColor[2]);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(riskInterpretation, margin, yPosition, {
    maxWidth: contentWidth,
  });

  addSpacing(10);
  checkPageBreak(20);

  // Summary Section
  doc.setTextColor(purpleColor[0], purpleColor[1], purpleColor[2]);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("Summary", margin, yPosition);
  yPosition += 8;

  doc.setTextColor(textColor[0], textColor[1], textColor[2]);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");

  const summaryData = [
    { label: "File Name:", value: check.file_name },
    { label: "Total Employees:", value: String(check.total_employees) },
    { label: "Violations Found:", value: String(check.violations_found) },
    {
      label: "Compliance Score:",
      value:
        check.compliance_score !== null
          ? check.compliance_score + "%"
          : "Pending",
    },
    {
      label: "Risk Score:",
      value: check.risk_score !== null ? check.risk_score + "/100" : "Pending",
    },
    { label: "Processing Time:", value: check.processing_time_seconds + "s" },
  ];

  summaryData.forEach((item) => {
    doc.setFont("helvetica", "bold");
    doc.text(item.label, margin, yPosition);
    doc.setFont("helvetica", "normal");
    doc.text(item.value, margin + 50, yPosition);
    yPosition += 6;
  });

  addSpacing(8);

  // Violations Breakdown by Severity
  checkPageBreak(20);

  doc.setTextColor(purpleColor[0], purpleColor[1], purpleColor[2]);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("Violations Breakdown", margin, yPosition);
  yPosition += 8;

  doc.setTextColor(textColor[0], textColor[1], textColor[2]);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");

  const violationsBySeverity = {
    critical: violations.filter((v) => v.severity === "critical").length,
    high: violations.filter((v) => v.severity === "high").length,
    medium: violations.filter((v) => v.severity === "medium").length,
    low: violations.filter((v) => v.severity === "low").length,
  };

  const breakdownData = [
    { label: "Critical:", value: violationsBySeverity.critical },
    { label: "High:", value: violationsBySeverity.high },
    { label: "Medium:", value: violationsBySeverity.medium },
    { label: "Low:", value: violationsBySeverity.low },
  ];

  breakdownData.forEach((item) => {
    doc.setFont("helvetica", "bold");
    doc.text(item.label, margin + 5, yPosition);
    doc.setFont("helvetica", "normal");
    doc.text(String(item.value), margin + 40, yPosition);
    yPosition += 6;
  });

  addSpacing(12);

  // Detailed Violations List
  if (violations.length > 0) {
    checkPageBreak(30);

    doc.setTextColor(purpleColor[0], purpleColor[1], purpleColor[2]);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("Detailed Violations", margin, yPosition);
    yPosition += 8;

    violations.forEach((violation, index) => {
      checkPageBreak(50);

      // Violation number and employee
      doc.setTextColor(purpleColor[0], purpleColor[1], purpleColor[2]);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text(`${index + 1}. ${violation.employee_name}`, margin, yPosition);
      yPosition += 8;

      // Violation details
      doc.setTextColor(textColor[0], textColor[1], textColor[2]);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");

      // Type
      doc.text(`Type: ${violation.violation_type}`, margin + 5, yPosition);
      yPosition += 5;

      // Severity
      doc.text(
        `Severity: ${violation.severity.toUpperCase()}`,
        margin + 5,
        yPosition,
      );
      yPosition += 6;

      // Description with proper wrapping
      if (violation.description) {
        const descLines = doc.splitTextToSize(
          violation.description,
          contentWidth - 15,
        );
        doc.setFont("helvetica", "bold");
        doc.text("Description:", margin + 5, yPosition);
        doc.setFont("helvetica", "normal");
        yPosition += 4;
        descLines.forEach((line: string) => {
          checkPageBreak(20);
          doc.text(line, margin + 10, yPosition);
          yPosition += 4;
        });
        yPosition += 2;
      }

      // Citation
      if (violation.law_citation) {
        doc.text(`Citation: ${violation.law_citation}`, margin + 5, yPosition);
        yPosition += 5;
      }

      // Penalty Estimate
      if (violation.penalty_estimate) {
        const penaltyLines = doc.splitTextToSize(
          violation.penalty_estimate,
          contentWidth - 15,
        );
        doc.setFont("helvetica", "bold");
        doc.text("Penalty Estimate:", margin + 5, yPosition);
        doc.setFont("helvetica", "normal");
        yPosition += 4;
        penaltyLines.forEach((line: string) => {
          doc.text(line, margin + 10, yPosition);
          yPosition += 4;
        });
        yPosition += 2;
      }

      // Current vs Required
      if (violation.current_value && violation.required_value) {
        const currentLines = doc.splitTextToSize(
          violation.current_value,
          contentWidth - 20,
        );
        const requiredLines = doc.splitTextToSize(
          violation.required_value,
          contentWidth - 20,
        );
        doc.setFont("helvetica", "bold");
        doc.text("Current:", margin + 5, yPosition);
        doc.setFont("helvetica", "normal");
        currentLines.forEach((line: string, i: number) => {
          doc.text(line, margin + 20, yPosition + i * 4);
        });
        yPosition += Math.max(currentLines.length * 4, 4) + 2;

        doc.setFont("helvetica", "bold");
        doc.text("Required:", margin + 5, yPosition);
        doc.setFont("helvetica", "normal");
        requiredLines.forEach((line: string, i: number) => {
          doc.text(line, margin + 20, yPosition + i * 4);
        });
        yPosition += Math.max(requiredLines.length * 4, 4) + 4;
      }

      // Suggested Fix
      if (violation.suggested_fix) {
        checkPageBreak(40);
        doc.setFont("helvetica", "bold");
        doc.text("Suggested Fix:", margin + 5, yPosition);
        doc.setFont("helvetica", "normal");
        yPosition += 5;

        const fixLines = doc.splitTextToSize(
          violation.suggested_fix,
          contentWidth - 15,
        );
        fixLines.forEach((line: string) => {
          checkPageBreak(15);
          doc.text(line, margin + 10, yPosition);
          yPosition += 4;
        });
        yPosition += 3;
      }

      // Separator between violations
      doc.setDrawColor(200, 200, 200);
      doc.line(margin, yPosition, pageWidth - margin, yPosition);
      addSpacing(8);
    });
  } else {
    doc.setTextColor(textColor[0], textColor[1], textColor[2]);
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text("No violations found. Payroll is compliant!", margin, yPosition);
    yPosition += 10;
  }

  // Wage Rate Disclaimer (if applicable)
  const hasWageViolations = violations.some(
    (v) =>
      v.violation_type === "minimum_wage" ||
      v.violation_type === "piece_rate_minimum_wage" ||
      v.violation_type === "commission_below_minimum",
  );
  if (hasWageViolations) {
    checkPageBreak(15);
    const slateGray: [number, number, number] = [100, 116, 139]; // slate-500
    doc.setTextColor(slateGray[0], slateGray[1], slateGray[2]);
    doc.setFontSize(8);
    doc.setFont("helvetica", "italic");
    doc.text(
      "* Rates based on latest publicly available ordinances. Verify locally.",
      margin,
      yPosition,
    );
    addSpacing(8);
  }

  // Footer
  checkPageBreak(15);
  doc.setDrawColor(goldColor[0], goldColor[1], goldColor[2]);
  doc.line(
    margin,
    pageHeight - margin - 10,
    pageWidth - margin,
    pageHeight - margin - 10,
  );

  doc.setTextColor(goldColor[0], goldColor[1], goldColor[2]);
  doc.setFontSize(8);
  doc.setFont("helvetica", "italic");
  doc.text(
    "Generated by Nozel - AI Payroll Compliance Checker",
    pageWidth / 2,
    pageHeight - margin + 2,
    { align: "center" },
  );

  // Save the PDF
  doc.save(`nozel-compliance-report-${check.id}.pdf`);
}

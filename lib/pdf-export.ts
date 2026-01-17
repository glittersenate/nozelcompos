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

  // Summary Section
  doc.setTextColor(purpleColor[0], purpleColor[1], purpleColor[2]);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("Summary", margin, yPosition);
  yPosition += 8;

  doc.setTextColor(textColor[0], textColor[1], textColor[2]);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");

  const summaryData = [
    `File Name: ${check.file_name}`,
    `Total Employees: ${check.total_employees}`,
    `Violations Found: ${check.violations_found}`,
    `Compliance Score: ${
      check.compliance_score !== null ? check.compliance_score + "%" : "Pending"
    }`,
    `Processing Time: ${check.processing_time_seconds}s`,
  ];

  summaryData.forEach((line) => {
    doc.text(line, margin, yPosition);
    yPosition += 6;
  });

  addSpacing(8);

  // Violations Breakdown by Severity
  checkPageBreak(20);

  doc.setTextColor(purpleColor[0], purpleColor[1], purpleColor[2]);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("Violations Breakdown", margin, yPosition);
  yPosition += 8;

  doc.setTextColor(textColor[0], textColor[1], textColor[2]);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");

  const violationsBySeverity = {
    critical: violations.filter((v) => v.severity === "critical").length,
    high: violations.filter((v) => v.severity === "high").length,
    medium: violations.filter((v) => v.severity === "medium").length,
    low: violations.filter((v) => v.severity === "low").length,
  };

  const breakdownData = [
    `Critical: ${violationsBySeverity.critical}`,
    `High: ${violationsBySeverity.high}`,
    `Medium: ${violationsBySeverity.medium}`,
    `Low: ${violationsBySeverity.low}`,
  ];

  breakdownData.forEach((line) => {
    doc.text(line, margin, yPosition);
    yPosition += 6;
  });

  addSpacing(12);

  // Detailed Violations List
  if (violations.length > 0) {
    checkPageBreak(30);

    doc.setTextColor(purpleColor[0], purpleColor[1], purpleColor[2]);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Detailed Violations", margin, yPosition);
    yPosition += 8;

    violations.forEach((violation, index) => {
      checkPageBreak(40);

      // Violation number and employee
      doc.setTextColor(purpleColor[0], purpleColor[1], purpleColor[2]);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text(`${index + 1}. ${violation.employee_name}`, margin, yPosition);
      yPosition += 6;

      // Violation details
      doc.setTextColor(textColor[0], textColor[1], textColor[2]);
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");

      doc.text(`Type: ${violation.violation_type}`, margin + 5, yPosition);
      yPosition += 5;

      doc.text(
        `Severity: ${violation.severity.toUpperCase()}`,
        margin + 5,
        yPosition,
      );
      yPosition += 5;

      doc.text(`Description: ${violation.description}`, margin + 5, yPosition);
      yPosition += 5;

      if (violation.law_citation) {
        doc.text(`Citation: ${violation.law_citation}`, margin + 5, yPosition);
        yPosition += 5;
      }

      if (violation.penalty_estimate) {
        doc.text(
          `Penalty Estimate: ${violation.penalty_estimate}`,
          margin + 5,
          yPosition,
        );
        yPosition += 5;
      }

      if (violation.current_value && violation.required_value) {
        doc.text(
          `Current: ${violation.current_value} | Required: ${violation.required_value}`,
          margin + 5,
          yPosition,
        );
        yPosition += 5;
      }

      if (violation.suggested_fix) {
        doc.text(`Fix: ${violation.suggested_fix}`, margin + 5, yPosition);
        yPosition += 5;
      }

      addSpacing(6);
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

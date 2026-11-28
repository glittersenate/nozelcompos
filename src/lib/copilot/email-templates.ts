/**
 * Email Template Generator for Compliance Copilot (India)
 *
 * Generates employee notification emails for payroll corrections and packages
 * them as a ZIP file for distribution.
 */

import type { PayrollCorrection } from "@/lib/correction-model";
import JSZip from "jszip";

export interface EmailTemplate {
  employeeName: string;
  employeeId: string;
  subject: string;
  body: string;
  corrections: Array<{
    type: string;
    amount: number;
    description: string;
  }>;
  totalAmount: number;
}

/** Generic component labels (no jurisdiction-specific earning codes). */
const COMPONENT_LABELS: Record<string, string> = {
  back_pay: "Back Pay",
  BACK_PAY: "Back Pay",
  statutory_dues: "Statutory Dues",
  STATUTORY_DUES: "Statutory Dues",
  other_adjustment: "Other Adjustment",
  OTHER_ADJUSTMENT: "Other Adjustment",
};

function earningTypeToDisplayName(type: string): string {
  return (
    COMPONENT_LABELS[type] ??
    type
      .toLowerCase()
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
  );
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(amount);
}

function getCurrentMonthYear(): string {
  return new Date().toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

function sanitizeFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s]+/g, "_")
    .substring(0, 50);
}

function groupByEmployee(
  corrections: PayrollCorrection[],
): Map<string, PayrollCorrection[]> {
  const grouped = new Map<string, PayrollCorrection[]>();
  corrections.forEach((correction) => {
    const key = correction.employee_id;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(correction);
  });
  return grouped;
}

/** One email template per employee, with all of their corrections. */
export function generateEmailTemplates(
  corrections: PayrollCorrection[],
): EmailTemplate[] {
  const templates: EmailTemplate[] = [];
  const grouped = groupByEmployee(corrections);
  const monthYear = getCurrentMonthYear();

  grouped.forEach((employeeCorrections, employeeId) => {
    if (employeeCorrections.length === 0) return;
    const firstCorrection = employeeCorrections[0];
    const employeeName = firstCorrection.employee_name;

    const correctionDetails = employeeCorrections.map((correction) => ({
      type: earningTypeToDisplayName(correction.earning_type),
      amount: correction.amount,
      description: correction.reason,
    }));

    const totalAmount = employeeCorrections.reduce(
      (sum, c) => sum + c.amount,
      0,
    );
    const subject = `Payroll Correction Notice - ${monthYear}`;
    const correctionsText = correctionDetails
      .map(
        (c) => `- ${c.type}: ${formatCurrency(c.amount)}\n  ${c.description}`,
      )
      .join("\n\n");

    const body = `Dear ${employeeName},

We have identified a payroll discrepancy affecting your recent pay period(s) and will be issuing a correction payment.

Correction Details:
${correctionsText}

Total Correction Amount: ${formatCurrency(totalAmount)}

This correction will be processed in your next regular payroll cycle.

If you have any questions about this correction, please contact the HR department.

Best regards,
HR Department`;

    templates.push({
      employeeName,
      employeeId,
      subject,
      body,
      corrections: correctionDetails,
      totalAmount,
    });
  });

  return templates;
}

/** Package email bodies into a ZIP archive. */
export async function generateEmailZip(
  templates: EmailTemplate[],
): Promise<Buffer> {
  const MAX_ZIP_BYTES = 25 * 1024 * 1024;
  const zip = new JSZip();

  let estimatedSize = 0;
  templates.forEach((template) => {
    const sanitizedName = sanitizeFilename(template.employeeName);
    const filename = `employee-notification-${sanitizedName}-${template.employeeId}.txt`;
    estimatedSize += Buffer.byteLength(template.body, "utf8");
    zip.file(filename, template.body);
  });

  if (estimatedSize > MAX_ZIP_BYTES) {
    throw new Error("Email templates exceed size limit");
  }

  let lastProgress = 0;
  return zip.generateAsync(
    {
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
      streamFiles: true,
    },
    (metadata) => {
      const progress = Math.floor(metadata.percent);
      if (progress >= lastProgress + 20) {
        lastProgress = progress;
        console.info(`[email-zip] ${progress}%`);
      }
    },
  );
}

/**
 * Email Template Generator for Compliance Copilot
 *
 * Generates professional employee notification emails for payroll corrections
 * and packages them as a ZIP file for distribution.
 */

import type { PayrollCorrection, EarningType } from "@/lib/correction-model";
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

/**
 * Convert earning type enum to display name
 */
function earningTypeToDisplayName(type: string): string {
  const displayNames: Record<string, string> = {
    REGULAR: "Regular Pay",
    OVERTIME: "Overtime Pay",
    DOUBLE_OVERTIME: "Double Overtime",
    ADJUSTMENT: "Adjustment",
    MEAL_BREAK_PREMIUM: "Meal Break Premium",
    SPLIT_SHIFT_PREMIUM: "Split Shift Premium",
    REST_BREAK_PREMIUM: "Rest Break Premium",
    REPORTING_TIME_PAY: "Reporting Time Pay",
    SPREAD_OF_HOURS_PAY: "Spread of Hours Pay",
    ON_CALL_PAY: "On-Call Pay",
    CALL_IN_PAY: "Call-In Pay",
    FINAL_WAGES_PENALTY: "Final Wages Penalty",
    SICK_LEAVE_PAY: "Sick Leave Pay",
    VACATION_PAYOUT: "Vacation Payout",
    BACK_WAGES: "Back Wages",
  };

  return displayNames[type] || type;
}

/**
 * Format currency amount for display
 */
function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

/**
 * Get current month and year for email subject
 */
function getCurrentMonthYear(): string {
  const date = new Date();
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

/**
 * Sanitize filename by replacing special characters
 */
function sanitizeFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s]+/g, "_")
    .substring(0, 50);
}

/**
 * Group corrections by employee
 */
function groupByEmployee(
  corrections: PayrollCorrection[],
): Map<string, PayrollCorrection[]> {
  const grouped = new Map<string, PayrollCorrection[]>();

  corrections.forEach((correction) => {
    const key = correction.employee_id;
    if (!grouped.has(key)) {
      grouped.set(key, []);
    }
    grouped.get(key)!.push(correction);
  });

  return grouped;
}

/**
 * Generate email templates from corrections
 * One template per employee with all their corrections
 */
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

    // Map corrections to template format
    const correctionDetails = employeeCorrections.map((correction) => ({
      type: earningTypeToDisplayName(correction.earning_type),
      amount: correction.amount,
      description: correction.reason,
    }));

    // Calculate total amount
    const totalAmount = employeeCorrections.reduce(
      (sum, c) => sum + c.amount,
      0,
    );

    // Generate subject
    const subject = `Payroll Correction Notice - ${monthYear}`;

    // Generate body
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

/**
 * Generate ZIP file containing email templates
 */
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
  const buffer = await zip.generateAsync(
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
  return buffer;
}

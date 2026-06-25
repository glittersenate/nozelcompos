"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { resend, FROM_EMAIL } from "@/lib/email/resend-client";
import { intakeRateLimiter } from "@/lib/intake-rate-limiter";
import { isBookDemoEnabled } from "@/lib/feature-flags";

const PAYROLL_PROVIDERS = ["adp", "gusto", "quickbooks", "rippling", "other"] as const;
const EMPLOYEE_COUNTS = ["lt25", "25-100", "100-500", "500+"] as const;
const CA_COVERAGE = ["yes", "no"] as const;

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please use a valid work email.")
    .max(254),
  company: z.string().trim().min(1, "Please enter your company.").max(200),
  role: z.string().trim().min(1, "Please enter your role.").max(120),
  payrollProvider: z.enum(PAYROLL_PROVIDERS, {
    errorMap: () => ({ message: "Please choose a payroll provider." }),
  }),
  employeeCount: z.enum(EMPLOYEE_COUNTS, {
    errorMap: () => ({ message: "Please choose an employee count." }),
  }),
  caCoverage: z.enum(CA_COVERAGE, {
    errorMap: () => ({ message: "Please indicate California coverage." }),
  }),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export type BookDemoFieldErrors = Partial<Record<keyof z.infer<typeof schema>, string>>;

export type BookDemoState =
  | { status: "idle" }
  | { status: "error"; error: string; fieldErrors?: BookDemoFieldErrors }
  | { status: "ok" };

function getClientIp(): string {
  const h = headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return (
    h.get("x-real-ip")?.trim() ||
    h.get("cf-connecting-ip")?.trim() ||
    "0.0.0.0"
  );
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function submitBookDemo(
  _prev: BookDemoState,
  formData: FormData,
): Promise<BookDemoState> {
  if (!isBookDemoEnabled()) {
    return {
      status: "error",
      error: "Demo bookings are paused right now. Please email hello@nozel.io.",
    };
  }

  const ip = getClientIp();
  const limit = intakeRateLimiter.check(ip);
  if (!limit.allowed) {
    return {
      status: "error",
      error: "Too many submissions from this network. Try again in an hour.",
    };
  }

  const raw = {
    name: formData.get("name")?.toString() ?? "",
    email: formData.get("email")?.toString() ?? "",
    company: formData.get("company")?.toString() ?? "",
    role: formData.get("role")?.toString() ?? "",
    payrollProvider: formData.get("payrollProvider")?.toString() ?? "",
    employeeCount: formData.get("employeeCount")?.toString() ?? "",
    caCoverage: formData.get("caCoverage")?.toString() ?? "",
    notes: formData.get("notes")?.toString() ?? "",
  };

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: BookDemoFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof typeof raw | undefined;
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      status: "error",
      error: "Please review the highlighted fields.",
      fieldErrors,
    };
  }

  const data = parsed.data;
  const submittedAt = new Date().toISOString();

  const salesTo = process.env.SALES_NOTIFICATION_EMAIL;
  if (!salesTo) {
    console.error("[book-demo] SALES_NOTIFICATION_EMAIL is not set");
    return {
      status: "error",
      error: "Something went wrong on our end. Please email hello@nozel.io.",
    };
  }

  const subject = `Demo request — ${data.company} (${data.employeeCount} CA employees)`;

  const rows: Array<[string, string]> = [
    ["Name", data.name],
    ["Work email", data.email],
    ["Company", data.company],
    ["Role", data.role],
    ["Payroll provider", data.payrollProvider],
    ["CA employee count", data.employeeCount],
    ["Currently in California?", data.caCoverage === "yes" ? "Yes" : "No"],
    ["Submitted", submittedAt],
  ];
  if (data.notes) rows.push(["Notes", data.notes]);

  const rowsHtml = rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#9a9690;font-family:ui-monospace,monospace;font-size:12px;text-transform:uppercase;letter-spacing:0.06em;vertical-align:top;">${escapeHtml(
          k,
        )}</td><td style="padding:6px 0;color:#1a1816;font-family:system-ui,sans-serif;font-size:14px;">${escapeHtml(v)}</td></tr>`,
    )
    .join("");

  const html = `
    <div style="background:#14110f;padding:32px 0;font-family:system-ui,sans-serif;">
      <div style="max-width:560px;margin:0 auto;padding:24px;background:#f4efe9;border-radius:8px;">
        <p style="margin:0 0 4px 0;font-size:11px;text-transform:uppercase;letter-spacing:0.16em;color:#9a9690;font-family:ui-monospace,monospace;">New demo request</p>
        <h1 style="margin:0 0 24px 0;font-size:20px;font-weight:500;color:#1a1816;">${escapeHtml(data.company)}</h1>
        <table style="width:100%;border-collapse:collapse;">${rowsHtml}</table>
      </div>
    </div>
  `;

  try {
    const response = await resend.emails.send({
      from: FROM_EMAIL,
      to: salesTo,
      reply_to: data.email,
      subject,
      html,
    });
    if (response.error) {
      console.error("[book-demo] Resend error:", response.error);
      return {
        status: "error",
        error: "Something went wrong on our end. Please email hello@nozel.io.",
      };
    }
    intakeRateLimiter.record(ip);
    return { status: "ok" };
  } catch (err) {
    console.error("[book-demo] Unexpected error:", err);
    return {
      status: "error",
      error: "Something went wrong on our end. Please email hello@nozel.io.",
    };
  }
}
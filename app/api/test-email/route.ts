import { NextResponse } from "next/server";
import { render } from "@react-email/render";
import { resend, FROM_EMAIL } from "@/lib/email/resend-client";
import WeeklySummaryEmail from "@/lib/email/templates/weekly-summary";

export async function POST(req: Request) {
  // Only allow in development environment
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Test endpoint only available in development" },
      { status: 403 }
    );
  }

  try {
    const { email } = await req.json();

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    // Render a sample email
    const emailHtml = await render(
      WeeklySummaryEmail({
        userName: "John Doe",
        totalChecks: 12,
        totalViolations: 8,
        avgComplianceScore: 87.5,
        criticalViolations: 2,
        dashboardUrl:
          process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000/dashboard",
      })
    );

    // Send test email
    const response = await resend.emails.send({
      from: FROM_EMAIL,
      to: email,
      subject: "Test - Your Weekly Compliance Summary",
      html: emailHtml,
    });

    if (response.error) {
      return NextResponse.json(
        { error: response.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Test email sent successfully",
      emailId: response.data?.id,
    });
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}

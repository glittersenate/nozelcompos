import { NextRequest } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getComplianceCheck, getUser, getViolationsByCheck } from "@/lib/db/queries";
import { renderComplianceReportBuffer } from "@/lib/pdf-report";

/**
 * Server-side PDF export.
 *
 * Renders the V2 compliance report on the Node server using
 * @react-pdf/renderer + the bundled Inter Tight (three static
 * weights) and JetBrains Mono TTFs, then returns the buffer as
 * application/pdf. The PDF generation never enters the client
 * bundle — the export button just navigates to this URL, which
 * keeps the results page bundle small.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return new Response("Unauthorized", { status: 401 });
    }

    const check = await getComplianceCheck(params.id, userId);
    if (!check) {
      return new Response("Analysis not found", { status: 404 });
    }

    let violations: any[] = [];
    try {
      violations = await getViolationsByCheck(params.id);
    } catch (e) {
      console.error("Failed to load violations for PDF", e);
    }

    const user = await getUser(userId);
    if (!user) {
      return new Response("User not found", { status: 404 });
    }

    const buffer = await renderComplianceReportBuffer(check, violations, user);

    // The Next.js / Web `Response` BodyInit type accepts an
    // ArrayBuffer or a Blob. Pass a *copy* into a fresh
    // ArrayBuffer so we don't leak the Node Buffer's underlying
    // memory into the runtime's body stream. This is the most
    // portable shape across Vercel's edge and node runtimes.
    const ab = new ArrayBuffer(buffer.byteLength);
    new Uint8Array(ab).set(buffer);

    return new Response(ab, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="nozel-compliance-report-${check.id}.pdf"`,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err: any) {
    console.error("PDF export failed", err);
    // Surface the actual error in the response body so the user can
    // read it in the browser download. The previous generic message
    // hid every real failure. Strip multi-line newlines because the
    // response body is shown in a single-line download dialog.
    const msg = (err?.message ?? String(err) ?? "unknown").replace(/\s+/g, " ");
    return new Response(`Failed: ${msg}`, { status: 500 });
  }
}

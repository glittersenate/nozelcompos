import { NextRequest, NextResponse } from "next/server";
import { cleanupExpiredTempUploads } from "@/lib/db/queries";

/**
 * Cron job to cleanup expired temp uploads.
 * Called hourly by Vercel Cron.
 */
export async function GET(req: NextRequest) {
  try {
    // Verify cron secret
    const authHeader = req.headers.get("authorization");
    const expectedSecret = `Bearer ${process.env.CRON_SECRET}`;

    if (authHeader !== expectedSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await cleanupExpiredTempUploads();

    return NextResponse.json({
      success: true,
      message: "Cleanup completed",
    });
  } catch (error) {
    console.error("Cleanup cron error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Cleanup failed",
      },
      { status: 500 }
    );
  }
}

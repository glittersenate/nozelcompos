import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { getCopilotMetrics } from "@/lib/monitoring/copilot-metrics";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const apiKey = req.headers.get("x-api-key");
  if (
    process.env.MONITORING_API_KEY &&
    apiKey !== process.env.MONITORING_API_KEY
  ) {
    return NextResponse.json({ status: "unauthorized" }, { status: 401 });
  }

  try {
    const startTime = Date.now();
    const { error } = await supabaseAdmin
      .from("copilot_actions")
      .select("id")
      .limit(1);

    if (error) {
      return NextResponse.json(
        { status: "degraded", error: error.message },
        { status: 503 },
      );
    }

    const metrics = getCopilotMetrics();

    return NextResponse.json({
      status: "healthy",
      responseTimeMs: Date.now() - startTime,
      metrics,
    });
  } catch (error) {
    return NextResponse.json(
      { status: "down", error: "Health check failed" },
      { status: 500 },
    );
  }
}

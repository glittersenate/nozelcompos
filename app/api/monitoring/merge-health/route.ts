import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  const start = Date.now();
  try {
    const apiKey = process.env.MERGE_PRODUCTION_ACCESS_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { status: "degraded", message: "Merge API key is not configured locally" },
        { status: 200 }
      );
    }

    // Ping Merge API URL to test connection
    const response = await fetch("https://api.merge.dev/api/hris/v1/employees", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    const latency = Date.now() - start;

    // We expect 401 Unauthorized if no X-Account-Token is passed, but connectivity itself is verified
    if (response.status === 401 || response.ok) {
      return NextResponse.json({
        status: "healthy",
        latency,
        message: "Merge API connectivity verified.",
      });
    }

    return NextResponse.json({
      status: "degraded",
      latency,
      message: `Merge API returned unexpected status: ${response.status}`,
    });
  } catch (error: any) {
    const latency = Date.now() - start;
    console.error("Merge connection health check failed:", error);
    return NextResponse.json(
      {
        status: "down",
        latency,
        error: error?.message || "Merge connection timed out or failed",
      },
      { status: 500 }
    );
  }
}

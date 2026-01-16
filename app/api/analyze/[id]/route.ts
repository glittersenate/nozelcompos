import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import {
  getComplianceCheck,
} from "@/lib/db/queries";
import { analyzePayrollCompliance } from "@/lib/compliance-analyzer";

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const checkId = params.id;
    const check = await getComplianceCheck(checkId, userId);

    if (!check) {
      return NextResponse.json({ error: "Check not found" }, { status: 404 });
    }

    // Trigger analysis
    await analyzePayrollCompliance(checkId, userId);

    return NextResponse.json({ success: true }, { status: 202 });
  } catch (error) {
    console.error("Analysis trigger error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to trigger analysis",
      },
      { status: 500 }
    );
  }
}

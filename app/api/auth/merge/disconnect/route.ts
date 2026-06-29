import { auth } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { updateUser } from "@/lib/db/queries";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Reset user integration parameters
    await updateUser(userId, {
      merge_account_token: null,
      payroll_provider: "csv",
      connected_at: null,
      last_sync_at: null,
    });

    return NextResponse.json({ success: true, message: "Disconnected successfully" });
  } catch (error: any) {
    console.error("Merge token disconnect error:", error);
    return NextResponse.json({ error: error?.message || "Internal server error" }, { status: 500 });
  }
}

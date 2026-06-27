import { auth } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { updateUser } from "@/lib/db/queries";
import { encrypt } from "@/lib/encryption";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { publicToken, integrationName } = body;

    if (!publicToken) {
      return NextResponse.json({ error: "Missing publicToken" }, { status: 400 });
    }

    const apiKey = process.env.MERGE_PRODUCTION_ACCESS_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "MERGE_PRODUCTION_ACCESS_KEY environment variable is not configured" },
        { status: 500 }
      );
    }

    // Exchange publicToken for accountToken
    const response = await fetch("https://api.merge.dev/api/hris/v1/account-token", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ public_token: publicToken }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return NextResponse.json(
        { error: `Failed to exchange token with Merge: ${errorText}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    const accountToken = data.account_token;

    if (!accountToken) {
      return NextResponse.json({ error: "Merge response missing account_token" }, { status: 500 });
    }

    // Encrypt accountToken
    const encryptedToken = encrypt(accountToken);

    // Save to user profile
    await updateUser(userId, {
      merge_account_token: encryptedToken,
      payroll_provider: integrationName || "merge",
      connected_at: new Date().toISOString(),
    });

    return NextResponse.json({ success: true, message: "Connected successfully" });
  } catch (error: any) {
    console.error("Merge token exchange error:", error);
    return NextResponse.json({ error: error?.message || "Internal server error" }, { status: 500 });
  }
}

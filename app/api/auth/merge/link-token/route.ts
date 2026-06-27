import { auth, currentUser } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    const user = await currentUser();
    if (!userId || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const apiKey = process.env.MERGE_PRODUCTION_ACCESS_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "MERGE_PRODUCTION_ACCESS_KEY environment variable is not configured" },
        { status: 500 }
      );
    }

    const response = await fetch("https://api.merge.dev/api/hris/v1/link-token", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        end_user_origin_id: userId,
        end_user_organization_name: "Nozel Payroll Client",
        end_user_email_address: user.emailAddresses[0]?.emailAddress || "user@nozel.in",
        categories: ["hris"],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      return NextResponse.json(
        { error: `Failed to create Merge Link Token: ${err}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json({ linkToken: data.link_token });
  } catch (error: any) {
    console.error("Merge link token generation error:", error);
    return NextResponse.json({ error: error?.message || "Internal server error" }, { status: 500 });
  }
}

import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getUser, updateUser } from "@/lib/db/queries";

export async function POST(req: Request) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { email_notifications_enabled } = await req.json();

    if (typeof email_notifications_enabled !== "boolean") {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400 }
      );
    }

    const user = await getUser(userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Update user preferences
    const updatedUser = await updateUser(userId, {
      email_notifications_enabled,
    });

    return NextResponse.json({
      success: true,
      email_notifications_enabled: updatedUser.email_notifications_enabled,
    });
  } catch (error) {
    console.error("Error updating notification preferences:", error);
    return NextResponse.json(
      { error: "Failed to update preferences" },
      { status: 500 }
    );
  }
}

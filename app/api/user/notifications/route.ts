import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getUser, updateUser } from "@/lib/db/queries";

export async function POST(req: Request) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { email_notifications_enabled, monthly_report_day } = body;

    const updateFields: Record<string, any> = {};

    if (typeof email_notifications_enabled === "boolean") {
      updateFields.email_notifications_enabled = email_notifications_enabled;
    }

    if (typeof monthly_report_day === "number") {
      if (monthly_report_day < 1 || monthly_report_day > 31) {
        return NextResponse.json(
          { error: "Invalid monthly report day" },
          { status: 400 }
        );
      }
      updateFields.monthly_report_day = Math.floor(monthly_report_day);
    }

    if (Object.keys(updateFields).length === 0) {
      return NextResponse.json(
        { error: "No fields to update" },
        { status: 400 }
      );
    }

    const user = await getUser(userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Update user preferences
    const updatedUser = await updateUser(userId, updateFields);

    return NextResponse.json({
      success: true,
      email_notifications_enabled: updatedUser.email_notifications_enabled,
      monthly_report_day: updatedUser.monthly_report_day,
    });
  } catch (error) {
    console.error("Error updating notification preferences:", error);
    return NextResponse.json(
      { error: "Failed to update preferences" },
      { status: 500 }
    );
  }
}

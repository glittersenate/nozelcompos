import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function GET(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const analysisId = searchParams.get("analysisId");

    // Get all chat sessions for this user/analysis
    let query = supabaseAdmin
      .from("chat_sessions")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });

    if (analysisId) {
      query = query.eq("analysis_id", analysisId);
    }

    const { data: sessions, error } = await query;

    if (error) {
      console.error("Error fetching chat sessions:", error);
      return NextResponse.json(
        { error: "Failed to fetch chat sessions" },
        { status: 500 }
      );
    }

    // Get message count for each session
    const sessionsWithCounts = await Promise.all(
      (sessions || []).map(async (session) => {
        const { count } = await supabaseAdmin
          .from("chat_messages")
          .select("*", { count: "exact", head: true })
          .eq("chat_session_id", session.id);

        return {
          ...session,
          messageCount: count || 0,
        };
      })
    );

    return NextResponse.json({
      success: true,
      sessions: sessionsWithCounts,
    });
  } catch (error) {
    console.error("Chat history error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

import { clerkClient } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const secret = searchParams.get("secret");

    // Protect the endpoint with a simple secret
    if (secret !== "yc_demo_2026") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const email = "yctest@gmail.com";
    const client = await clerkClient();
    const users = await client.users.getUserList({
      emailAddress: [email],
    });

    const clerkUser = users.data[0];
    if (!clerkUser) {
      return NextResponse.json({ error: "Demo user not found in Clerk" }, { status: 404 });
    }

    // Ensure user exists in Supabase users table
    const { data: existingUser } = await supabaseAdmin
      .from("users")
      .select("id")
      .eq("id", clerkUser.id)
      .single();

    if (!existingUser) {
      // Create user record in Supabase
      const { error: insertError } = await supabaseAdmin.from("users").insert({
        id: clerkUser.id,
        email: email,
        name: "YC Reviewer",
        trial_started_at: new Date().toISOString(),
        trial_checks_used: 0,
        subscription_status: "active", // YC gets active status automatically
      });

      if (insertError) {
        console.error("Failed to insert YC demo user:", insertError);
        return NextResponse.json({ error: "Failed to initialize user session" }, { status: 500 });
      }
    } else {
      // Ensure subscription status is active for YC review
      await supabaseAdmin
        .from("users")
        .update({ subscription_status: "active" })
        .eq("id", clerkUser.id);
    }

    // Create a one-time sign-in token
    const signInToken = await client.signInTokens.createSignInToken({
      userId: clerkUser.id,
      expiresInSeconds: 300, // 5 minutes expiration
    });

    return NextResponse.redirect(signInToken.url);
  } catch (error) {
    console.error("YC login helper error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

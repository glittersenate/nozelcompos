import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/db/queries";
import { createCheckoutSession } from "@/lib/dodo";

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("Authorization");
    const adminSecret = process.env.ADMIN_SECRET;
    const hasValidSecret =
      !!adminSecret &&
      !!authHeader &&
      authHeader === `Bearer ${adminSecret}`;

    let body: any = {};
    try {
      body = await req.json();
    } catch (e) {
      // Body might be empty
    }

    let targetUserId: string | null = null;
    let targetUserEmail: string | null = null;
    let targetUserName: string | null = null;

    if (hasValidSecret) {
      targetUserId = body.userId || null;
      targetUserEmail = body.userEmail || null;
      targetUserName = body.userName || null;

      if (!targetUserId) {
        return NextResponse.json(
          { error: "userId is required for secret-based checkout" },
          { status: 400 }
        );
      }
    } else {
      const { userId: clerkUserId } = await auth();
      if (!clerkUserId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const loggedInUser = await getUser(clerkUserId);
      if (!loggedInUser || loggedInUser.subscription_status !== "admin") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      targetUserId = body.userId || clerkUserId;
      targetUserEmail = body.userEmail || null;
      targetUserName = body.userName || null;
    }

    // At this point targetUserId is guaranteed non-null: the admin-secret
    // path returns early when it's missing, and the authenticated path
    // falls back to clerkUserId. The narrowing is just for the type system.
    if (!targetUserId) {
      return NextResponse.json(
        { error: "Unable to resolve target user" },
        { status: 400 }
      );
    }

    const targetUser = await getUser(targetUserId);
    if (!targetUser) {
      return NextResponse.json(
        { error: `Target user ${targetUserId} not found` },
        { status: 404 }
      );
    }

    // Check if target user is already on active subscription
    if (targetUser.subscription_status === "active") {
      return NextResponse.json(
        { error: "Target user already has active subscription" },
        { status: 400 }
      );
    }

    // Create DodoPayments checkout session
    const session = await createCheckoutSession({
      userEmail: targetUserEmail || targetUser.email,
      userName: targetUserName || targetUser.name,
      userId: targetUserId,
    });

    // Return the checkout URL
    return NextResponse.json({ sessionUrl: session.checkout_url });
  } catch (error) {
    console.error("Checkout error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to create checkout",
      },
      { status: 500 }
    );
  }
}

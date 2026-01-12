import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/db/queries";
import { createCheckoutSession } from "@/lib/dodo";

export async function POST(req: Request) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await getUser(userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Check if user is already on active subscription
    if (user.subscription_status === "active") {
      return NextResponse.json(
        { error: "User already has active subscription" },
        { status: 400 }
      );
    }

    // Create DodoPayments checkout session
    const session = await createCheckoutSession({
      userEmail: user.email,
      userName: user.name,
      userId,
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

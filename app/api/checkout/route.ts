import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getUser, updateUser } from "@/lib/db/queries";
import { createCheckoutSession, createCustomer } from "@/lib/stripe";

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

    let stripeCustomerId = user.stripe_customer_id;

    // Create Stripe customer if not exists
    if (!stripeCustomerId) {
      const customer = await createCustomer(user.email);
      stripeCustomerId = customer.id;

      // Save stripe_customer_id to database
      await updateUser(userId, {
        stripe_customer_id: stripeCustomerId,
      });
    }

    // Create checkout session
    const sessionUrl = await createCheckoutSession(
      userId,
      user.email,
      stripeCustomerId
    );

    return NextResponse.json({ sessionUrl });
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

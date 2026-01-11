import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase-admin";

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

export async function POST(req: Request) {
  const body = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!webhookSecret || !signature) {
    return NextResponse.json(
      { error: "Missing webhook secret or signature" },
      { status: 400 }
    );
  }

  let event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (error) {
    console.error("Webhook signature verification failed:", error);
    return NextResponse.json(
      { error: "Webhook signature verification failed" },
      { status: 400 }
    );
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as any;
        const userId = session.metadata?.userId;
        const stripeCustomerId = session.customer;

        if (userId && stripeCustomerId) {
          // Update user with stripe_customer_id and subscription status using admin client
          await supabaseAdmin
            .from("users")
            .update({
              stripe_customer_id: stripeCustomerId,
              subscription_status: "active",
            })
            .eq("id", userId);
        }
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as any;
        const stripeCustomerId = subscription.customer;

        // Find user by stripe_customer_id
        const { data: users } = await supabaseAdmin
          .from("users")
          .select("id")
          .eq("stripe_customer_id", stripeCustomerId)
          .single();

        if (users) {
          // Map Stripe subscription status to app status
          // Treat 'active' and 'trialing' as active, only mark terminal states as expired
          const appStatus =
            subscription.status === "active" ||
            subscription.status === "trialing"
              ? "active"
              : "expired";
          await supabaseAdmin
            .from("users")
            .update({ subscription_status: appStatus })
            .eq("id", users.id);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as any;
        const stripeCustomerId = subscription.customer;

        // Find user by stripe_customer_id
        const { data: users } = await supabaseAdmin
          .from("users")
          .select("id")
          .eq("stripe_customer_id", stripeCustomerId)
          .single();

        if (users) {
          await supabaseAdmin
            .from("users")
            .update({ subscription_status: "expired" })
            .eq("id", users.id);
        }
        break;
      }

      default:
        // Return 200 for unhandled events to prevent retries
        break;
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Webhook handler error:", error);
    // Still return 200 to prevent Stripe retry
    return NextResponse.json({ received: true });
  }
}

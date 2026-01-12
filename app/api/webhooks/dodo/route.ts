import { NextResponse } from "next/server";
import { updateUser } from "@/lib/db/queries";
import { dodo } from "@/lib/dodo";

const webhookSecret = process.env.DODO_WEBHOOK_SECRET;

export async function POST(req: Request) {
  const signature = req.headers.get("x-dodo-signature");

  if (!signature || !webhookSecret) {
    return NextResponse.json(
      { error: "Missing signature or webhook secret" },
      { status: 400 }
    );
  }

  try {
    const body = await req.text();

    // Verify webhook signature
    // Note: DodoPayments uses HMAC-SHA256 for signature verification
    const crypto = require("crypto");
    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(body)
      .digest("hex");

    if (signature !== expectedSignature) {
      return NextResponse.json(
        { error: "Invalid signature" },
        { status: 401 }
      );
    }

    const event = JSON.parse(body);

    // Handle different event types
    switch (event.event_type) {
      case "payment.success":
      case "subscription.created": {
        // Extract userId from metadata
        const userId = event.data.metadata?.userId;
        const paymentId = event.data.id;

        if (userId) {
          // Update user subscription status
          await updateUser(userId, {
            subscription_status: "active",
            dodo_payment_id: paymentId,
          });

          console.log(
            `✅ Subscription activated for user ${userId} (Payment: ${paymentId})`
          );
        }
        break;
      }

      case "subscription.updated": {
        const userId = event.data.metadata?.userId;
        const status = event.data.status;

        if (userId) {
          // Map DodoPayments status to your app's status
          let subscriptionStatus: "trial" | "active" | "expired";

          if (status === "active" || status === "trialing") {
            subscriptionStatus = "active";
          } else if (status === "canceled" || status === "expired") {
            subscriptionStatus = "expired";
          } else {
            subscriptionStatus = "trial";
          }

          await updateUser(userId, {
            subscription_status: subscriptionStatus,
          });

          console.log(
            `✅ Subscription updated for user ${userId}: ${subscriptionStatus}`
          );
        }
        break;
      }

      case "subscription.canceled":
      case "subscription.expired": {
        const userId = event.data.metadata?.userId;

        if (userId) {
          await updateUser(userId, {
            subscription_status: "expired",
          });

          console.log(`✅ Subscription ended for user ${userId}`);
        }
        break;
      }

      default:
        console.log(`⚠️ Unhandled event type: ${event.event_type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Webhook error:", error);
    // Still return 200 to prevent DodoPayments retry
    return NextResponse.json({ received: true }, { status: 200 });
  }
}

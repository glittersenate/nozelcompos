import { NextResponse } from "next/server";
import { updateUser } from "@/lib/db/queries";
import { dodo } from "@/lib/dodo";

const webhookSecret = process.env.DODO_WEBHOOK_SECRET;

export async function POST(req: Request) {
  const signature = req.headers.get("x-dodo-signature");

  if (!signature || !webhookSecret) {
    return NextResponse.json(
      { error: "Missing signature or webhook secret" },
      { status: 400 },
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
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const event = JSON.parse(body);

    console.log(`📩 Dodo webhook received: ${event.event_type}`);

    // Handle different event types (per Dodo Payments docs)
    switch (event.event_type) {
      // ── Payment Events ──
      case "payment.succeeded": {
        const userId = event.data.metadata?.userId;
        const paymentId = event.data.payment_id || event.data.id;

        if (userId) {
          await updateUser(userId, {
            subscription_status: "active",
            dodo_payment_id: paymentId,
          });
          console.log(
            `✅ Payment succeeded for user ${userId} (Payment: ${paymentId})`,
          );
        }
        break;
      }

      case "payment.failed": {
        const userId = event.data.metadata?.userId;
        if (userId) {
          console.log(`❌ Payment failed for user ${userId}`);
        }
        break;
      }

      case "payment.processing": {
        const userId = event.data.metadata?.userId;
        if (userId) {
          console.log(`⏳ Payment processing for user ${userId}`);
        }
        break;
      }

      case "payment.cancelled": {
        const userId = event.data.metadata?.userId;
        if (userId) {
          console.log(`🚫 Payment cancelled for user ${userId}`);
        }
        break;
      }

      // ── Subscription Events ──
      case "subscription.active": {
        const userId = event.data.metadata?.userId;
        const subscriptionId = event.data.subscription_id || event.data.id;

        if (userId) {
          await updateUser(userId, {
            subscription_status: "active",
            dodo_payment_id: subscriptionId,
          });
          console.log(
            `✅ Subscription active for user ${userId} (Sub: ${subscriptionId})`,
          );
        }
        break;
      }

      case "subscription.updated":
      case "subscription.plan_changed": {
        const userId = event.data.metadata?.userId;
        const status = event.data.status;

        if (userId) {
          let subscriptionStatus: "trial" | "active" | "expired";

          if (status === "active") {
            subscriptionStatus = "active";
          } else if (
            status === "cancelled" ||
            status === "expired" ||
            status === "failed"
          ) {
            subscriptionStatus = "expired";
          } else {
            // pending, on_hold — keep active for now
            subscriptionStatus = "active";
          }

          await updateUser(userId, {
            subscription_status: subscriptionStatus,
          });
          console.log(
            `✅ Subscription updated for user ${userId}: ${subscriptionStatus}`,
          );
        }
        break;
      }

      case "subscription.renewed": {
        const userId = event.data.metadata?.userId;
        if (userId) {
          await updateUser(userId, {
            subscription_status: "active",
          });
          console.log(`✅ Subscription renewed for user ${userId}`);
        }
        break;
      }

      case "subscription.on_hold": {
        const userId = event.data.metadata?.userId;
        if (userId) {
          console.log(`⏸️ Subscription on hold for user ${userId}`);
          // Keep active for grace period — webhook for cancelled/expired will handle actual expiry
        }
        break;
      }

      case "subscription.cancelled":
      case "subscription.expired":
      case "subscription.failed": {
        const userId = event.data.metadata?.userId;

        if (userId) {
          await updateUser(userId, {
            subscription_status: "expired",
          });
          console.log(
            `✅ Subscription ended for user ${userId} (${event.event_type})`,
          );
        }
        break;
      }

      // ── Refund Events ──
      case "refund.succeeded": {
        const userId = event.data.metadata?.userId;
        if (userId) {
          await updateUser(userId, {
            subscription_status: "expired",
          });
          console.log(
            `💸 Refund succeeded for user ${userId} — subscription expired`,
          );
        }
        break;
      }

      case "refund.failed": {
        const userId = event.data.metadata?.userId;
        if (userId) {
          console.log(`❌ Refund failed for user ${userId}`);
        }
        break;
      }

      // ── Dispute Events ──
      case "dispute.opened":
      case "dispute.challenged": {
        const userId = event.data.metadata?.userId;
        if (userId) {
          console.log(`⚠️ Dispute ${event.event_type} for user ${userId}`);
        }
        break;
      }

      case "dispute.lost": {
        const userId = event.data.metadata?.userId;
        if (userId) {
          await updateUser(userId, {
            subscription_status: "expired",
          });
          console.log(
            `❌ Dispute lost for user ${userId} — subscription expired`,
          );
        }
        break;
      }

      case "dispute.won":
      case "dispute.accepted":
      case "dispute.expired":
      case "dispute.cancelled": {
        const userId = event.data.metadata?.userId;
        if (userId) {
          console.log(`ℹ️ Dispute ${event.event_type} for user ${userId}`);
        }
        break;
      }

      default:
        console.log(`⚠️ Unhandled Dodo event type: ${event.event_type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Webhook error:", error);
    // Still return 200 to prevent DodoPayments retry
    return NextResponse.json({ received: true }, { status: 200 });
  }
}

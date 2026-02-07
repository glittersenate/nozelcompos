import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getUser, updateUser } from "@/lib/db/queries";
import { dodo } from "@/lib/dodo";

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

    if (user.subscription_status !== "active") {
      return NextResponse.json(
        { error: "No active subscription to cancel" },
        { status: 400 }
      );
    }

    if (!user.dodo_payment_id) {
      return NextResponse.json(
        { error: "No payment record found" },
        { status: 400 }
      );
    }

    // Look up the customer's active subscriptions by email
    const customers = await dodo.customers.list({ email: user.email });
    const customerList = [];
    for await (const customer of customers) {
      customerList.push(customer);
    }

    if (customerList.length === 0) {
      // No Dodo customer found — just expire locally
      await updateUser(userId, { subscription_status: "expired" });
      return NextResponse.json({ success: true, message: "Subscription cancelled" });
    }

    const customerId = customerList[0].customer_id;

    // Find active subscriptions for this customer
    const subscriptions = await dodo.subscriptions.list({
      customer_id: customerId,
      status: "active",
    });
    const subList = [];
    for await (const sub of subscriptions) {
      subList.push(sub);
    }

    if (subList.length > 0) {
      // Cancel at end of current billing period (graceful)
      await dodo.subscriptions.update(subList[0].subscription_id, {
        cancel_at_next_billing_date: true,
      });

      console.log(
        `✅ Subscription ${subList[0].subscription_id} set to cancel at next billing date for user ${userId}`
      );
    }

    // Update local status — still active until period ends
    // The webhook will handle the actual expiration
    return NextResponse.json({
      success: true,
      message: "Subscription will cancel at the end of your current billing period",
    });
  } catch (error) {
    console.error("Cancel subscription error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to cancel subscription",
      },
      { status: 500 }
    );
  }
}

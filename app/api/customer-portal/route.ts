import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/db/queries";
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

    console.log(
      `[Customer Portal] User: ${user.email}, Dodo ID: ${user.dodo_payment_id}`,
    );

    try {
      // Look up the Dodo customer by email
      console.log(
        `[Customer Portal] Listing Dodo customers for: ${user.email}`,
      );
      const customers = await dodo.customers.list({ email: user.email });
      const customerList = [];
      for await (const customer of customers) {
        customerList.push(customer);
        console.log(
          `[Customer Portal] Found customer: ${customer.customer_id}`,
        );
      }

      if (customerList.length > 0) {
        const customerId = customerList[0].customer_id;
        console.log(
          `[Customer Portal] Creating portal session for: ${customerId}`,
        );
        const portalSession =
          await dodo.customers.customerPortal.create(customerId);
        console.log(`[Customer Portal] Portal created: ${portalSession.link}`);
        return NextResponse.json({ portalUrl: portalSession.link });
      }

      console.log(
        `[Customer Portal] No Dodo customers found for: ${user.email}`,
      );
    } catch (dodError) {
      console.error("[Customer Portal] Dodo API error:", dodError);
    }

    // Fallback: Return a message about contacting support
    return NextResponse.json(
      {
        error:
          "Billing portal not available. No payment record found. Please upgrade through checkout first, or contact support.",
      },
      { status: 404 },
    );
  } catch (error) {
    console.error("Customer portal error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to open billing portal",
      },
      { status: 500 },
    );
  }
}

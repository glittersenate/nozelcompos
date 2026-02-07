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

    // Look up the Dodo customer by email
    const customers = await dodo.customers.list({ email: user.email });
    const customerList = [];
    for await (const customer of customers) {
      customerList.push(customer);
    }

    if (customerList.length === 0) {
      return NextResponse.json(
        { error: "No billing account found. You may not have made a payment yet." },
        { status: 404 }
      );
    }

    // Use the most recent customer record
    const customerId = customerList[0].customer_id;

    // Create a customer portal session
    const portalSession = await dodo.customers.customerPortal.create(customerId);

    return NextResponse.json({ portalUrl: portalSession.link });
  } catch (error) {
    console.error("Customer portal error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to open billing portal",
      },
      { status: 500 }
    );
  }
}

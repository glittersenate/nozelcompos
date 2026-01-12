import DodoPayments from "dodopayments";

if (!process.env.DODO_PAYMENTS_API_KEY) {
  throw new Error("DODO_PAYMENTS_API_KEY environment variable is not set");
}

const dodo = new DodoPayments({
  bearerToken: process.env.DODO_PAYMENTS_API_KEY,
  environment:
    process.env.NODE_ENV === "production" ? "live_mode" : "test_mode",
});

export async function createCheckoutSession({
  userEmail,
  userName,
  userId,
}: {
  userEmail: string;
  userName?: string | null;
  userId: string;
}) {
  if (!process.env.DODO_PRODUCT_ID) {
    throw new Error("DODO_PRODUCT_ID environment variable is not set");
  }

  if (!process.env.NEXT_PUBLIC_APP_URL) {
    throw new Error("NEXT_PUBLIC_APP_URL environment variable is not set");
  }

  const session = await dodo.checkoutSessions.create({
    product_cart: [
      {
        product_id: process.env.DODO_PRODUCT_ID,
        quantity: 1,
      },
    ],
    customer: {
      email: userEmail,
      name: userName || "Customer",
    },
    return_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard?upgrade=success`,
    metadata: {
      userId, // Pass userId for webhook processing
    },
  });

  return session;
}

export { dodo };

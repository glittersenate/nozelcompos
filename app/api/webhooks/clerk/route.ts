import { Webhook } from "svix";
import { headers } from "next/headers";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { getInvitation, activateInvitation } from "@/lib/db/queries";

export async function POST(req: Request) {
  const headerPayload = await headers();
  const svix_id = headerPayload.get("svix-id");
  const svix_timestamp = headerPayload.get("svix-timestamp");
  const svix_signature = headerPayload.get("svix-signature");

  if (!svix_id || !svix_timestamp || !svix_signature) {
    return new Response("Error: Missing Svix headers", { status: 400 });
  }

  const body = await req.text();
  const wh = new Webhook(process.env.CLERK_WEBHOOK_SECRET || "");

  let evt: any;
  try {
    evt = wh.verify(body, {
      "svix-id": svix_id,
      "svix-timestamp": svix_timestamp,
      "svix-signature": svix_signature,
    });
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return new Response("Error: Invalid webhook signature", { status: 400 });
  }

  if (evt.type === "user.created") {
    const { id, email_addresses, first_name, last_name } = evt.data;

    if (!id || !email_addresses || email_addresses.length === 0) {
      return new Response("Error: Missing user data", { status: 400 });
    }

    const email = email_addresses[0].email_address;
    const name = [first_name, last_name].filter(Boolean).join(" ") || null;

    try {
      // Check invitation status
      const invitation = await getInvitation(email);
      if (!invitation || invitation.status !== "pending") {
        console.warn(`Uninvited signup attempt rejected for email: ${email}`);
        return new Response("User not invited", { status: 200 });
      }

      // Check if user already exists (by ID or email)
      const { data: existingUser } = await supabaseAdmin
        .from("users")
        .select("id, email")
        .or(`id.eq.${id},email.eq.${email}`)
        .single();

      if (existingUser) {
        // User exists, update their info if needed
        const { error: updateError } = await supabaseAdmin
          .from("users")
          .update({
            id,
            name,
            email, // Update email in case it changed in Clerk
          })
          .eq("id", existingUser.id);

        if (updateError) {
          console.error("Error updating user in Supabase:", updateError);
          return new Response("Error: Failed to update user", { status: 500 });
        }

        return new Response("User updated successfully", { status: 200 });
      }

      // User doesn't exist, create new user
      const { error } = await supabaseAdmin.from("users").insert({
        id,
        email,
        name,
        trial_started_at: new Date().toISOString(),
        trial_checks_used: 0,
        subscription_status: "trial",
        dodo_payment_id: null,
      });

      if (error) {
        console.error("Error creating user in Supabase:", error);
        return new Response("Error: Failed to create user", { status: 500 });
      }

      // Activate invitation
      await activateInvitation(email);

      return new Response("User created successfully", { status: 200 });
    } catch (error) {
      console.error("Webhook error:", error);
      return new Response("Error: Failed to process webhook", { status: 500 });
    }
  }

  return new Response("Webhook received but not processed", { status: 200 });
}

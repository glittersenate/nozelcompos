import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import {
  createApiKey,
  getApiKeys,
  revokeApiKey,
  getUser,
} from "@/lib/db/queries";
import { updateApiKeyWebhookUrl, getApiKeyByKey } from "@/lib/db/queries";
import type { ApiKey } from "@/types/database";

// GET /api/v1/keys - List all API keys for authenticated user
export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const apiKeys = await getApiKeys(userId);

    // Mask keys for security (show only last 8 characters)
    const maskedKeys = apiKeys.map((key: ApiKey) => ({
      ...key,
      key: `api_nozel_...${key.key.slice(-8)}`,
    }));

    return NextResponse.json({ apiKeys: maskedKeys });
  } catch (error) {
    console.error("Error fetching API keys:", error);
    return NextResponse.json(
      { error: "Failed to fetch API keys" },
      { status: 500 },
    );
  }
}

// POST /api/v1/keys - Create new API key
export async function POST(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check user subscription status
    const user = await getUser(userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Only allow Pro users to create API keys
    if (user.subscription_status !== "active") {
      return NextResponse.json(
        { error: "API access requires Pro subscription" },
        { status: 403 },
      );
    }

    const body = await req.json();
    const { name, webhook_url } = body;

    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json(
        { error: "API key name is required" },
        { status: 400 },
      );
    }

    // Limit to 5 API keys per user
    const existingKeys = await getApiKeys(userId);
    if (existingKeys.length >= 5) {
      return NextResponse.json(
        { error: "Maximum 5 API keys allowed per user" },
        { status: 400 },
      );
    }

    // Determine rate limit tier based on subscription
    const rateLimitTier =
      user.subscription_status === "active" ? "pro" : "free";

    // Optional webhook URL validation
    let webhookUrlToSave: string | null = null;
    if (webhook_url) {
      try {
        const url = new URL(webhook_url);
        if (url.protocol !== "https:") {
          return NextResponse.json(
            { error: "Webhook URL must use HTTPS" },
            { status: 400 },
          );
        }
        webhookUrlToSave = url.toString();
      } catch {
        return NextResponse.json(
          { error: "Invalid webhook URL" },
          { status: 400 },
        );
      }
    }

    const apiKey = await createApiKey(
      userId,
      name.trim(),
      rateLimitTier,
      webhookUrlToSave,
    );

    return NextResponse.json({
      success: true,
      apiKey: {
        ...apiKey,
        // Return full key only on creation (user won't see it again)
        key: apiKey.key,
      },
      message:
        "API key created successfully. Save this key securely - you won't see it again.",
    });
  } catch (error) {
    console.error("Error creating API key:", error);
    return NextResponse.json(
      { error: "Failed to create API key" },
      { status: 500 },
    );
  }
}
// PATCH /api/v1/keys - Update webhook URL or test webhook
export async function PATCH(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { keyId, webhook_url, test_webhook } = body as {
      keyId: string;
      webhook_url?: string | null;
      test_webhook?: boolean;
    };

    if (!keyId || typeof keyId !== "string") {
      return NextResponse.json(
        { error: "API key ID is required" },
        { status: 400 },
      );
    }

    let webhookUrlToSave: string | null | undefined = undefined;
    if (webhook_url !== undefined) {
      if (webhook_url === null || webhook_url === "") {
        webhookUrlToSave = null;
      } else {
        try {
          const url = new URL(webhook_url);
          if (url.protocol !== "https:") {
            return NextResponse.json(
              { error: "Webhook URL must use HTTPS" },
              { status: 400 },
            );
          }
          webhookUrlToSave = url.toString();
        } catch {
          return NextResponse.json(
            { error: "Invalid webhook URL" },
            { status: 400 },
          );
        }
      }
    }

    let updated: ApiKey | null = null;
    if (webhookUrlToSave !== undefined) {
      updated = await updateApiKeyWebhookUrl(keyId, userId, webhookUrlToSave);
    }

    if (test_webhook) {
      // Perform a simple test: send a minimal payload if webhook_url exists
      const list = await getApiKeys(userId);
      const current = list.find((k: ApiKey) => k.id === keyId);
      if (!current || !current.webhook_url) {
        return NextResponse.json(
          { error: "Webhook URL not set for this API key" },
          { status: 400 },
        );
      }
      // Send a sample payload via webhook sender
      try {
        const { sendWebhookWithRetry } = await import("@/lib/webhook-sender");
        const payload = {
          event: "batch.completed",
          batch_id: "test",
          timestamp: new Date().toISOString(),
          data: {
            total_employees: 1,
            violations_found: 0,
            compliance_score: 100,
            risk_score: 0,
            processing_time_seconds: 0,
            status: "completed",
          },
        };
        await sendWebhookWithRetry(
          current.webhook_url,
          payload as any,
          current.key,
          current.id,
          "test",
        );
      } catch (e) {
        return NextResponse.json(
          { error: "Failed to send test webhook" },
          { status: 500 },
        );
      }
      return NextResponse.json({ success: true, tested: true });
    }

    return NextResponse.json({ success: true, apiKey: updated });
  } catch (error) {
    console.error("Error updating API key webhook URL:", error);
    return NextResponse.json(
      { error: "Failed to update API key" },
      { status: 500 },
    );
  }
}

// DELETE /api/v1/keys - Revoke API key
export async function DELETE(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { keyId } = body;

    if (!keyId || typeof keyId !== "string") {
      return NextResponse.json(
        { error: "API key ID is required" },
        { status: 400 },
      );
    }

    await revokeApiKey(keyId, userId);

    return NextResponse.json({
      success: true,
      message: "API key revoked successfully",
    });
  } catch (error) {
    console.error("Error revoking API key:", error);
    return NextResponse.json(
      { error: "Failed to revoke API key" },
      { status: 500 },
    );
  }
}

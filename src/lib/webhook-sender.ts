import crypto from "crypto";
import { createWebhookLog, updateWebhookLog } from "@/lib/db/queries";
import type { WebhookPayload } from "@/types/api";

function generateWebhookSignature(payload: string, secret: string): string {
  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(payload);
  return hmac.digest("hex");
}

async function sendOnce(
  url: string,
  payload: WebhookPayload,
  apiKey: string,
  logId: string
): Promise<{ ok: boolean; status: number; body: string }> {
  const bodyStr = JSON.stringify(payload);
  const signature = generateWebhookSignature(bodyStr, apiKey);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Nozel-Signature": signature,
      "X-Nozel-Event": payload.event,
    },
    body: bodyStr,
  });

  const text = await res.text().catch(() => "");
  await updateWebhookLog(logId, {
    last_attempt_at: new Date().toISOString() as any,
    response_status: res.status,
    response_body: text,
    status: res.ok ? "success" : "failed",
    attempts: undefined as any, // we'll set attempts in the retry loop
  });

  return { ok: res.ok, status: res.status, body: text };
}

export async function sendWebhookWithRetry(
  url: string,
  payload: WebhookPayload,
  apiKey: string,
  apiKeyId: string,
  checkId: string
): Promise<boolean> {
  const log = await createWebhookLog({
    api_key_id: apiKeyId,
    check_id: checkId,
    webhook_url: url,
    payload: payload as any,
    status: "pending",
    attempts: 0,
    last_attempt_at: null,
    response_status: null,
    response_body: null,
    error_message: null,
  });

  const backoffs = [0, 5000, 25000]; // 3 attempts: immediate, +5s, +25s
  let attempt = 0;

  for (const delay of backoffs) {
    if (delay > 0) {
      await new Promise((r) => setTimeout(r, delay));
    }

    attempt += 1;
    await updateWebhookLog(log.id, { attempts: attempt });

    try {
      const result = await sendOnce(url, payload, apiKey, log.id);
      if (result.ok) return true;
    } catch (error: any) {
      await updateWebhookLog(log.id, {
        status: "failed",
        last_attempt_at: new Date().toISOString() as any,
        error_message: error?.message || String(error),
      });
    }
  }

  // Mark as failed if all retries exhausted
  await updateWebhookLog(log.id, {
    status: "failed",
    last_attempt_at: new Date().toISOString() as any,
  });

  return false;
}

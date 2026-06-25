import type { User } from "@/types/database";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { getApiKeyByKey } from "@/lib/db/queries";
import type { ApiKey } from "@/types/database";

export interface TrialStatus {
  isTrialActive: boolean;
  daysRemaining: number;
  checksRemaining: number;
  canPerformCheck: boolean;
}

export async function getTrialStatus(user: User): Promise<TrialStatus> {
  const now = new Date();
  const trialStartDate = user.trial_started_at
    ? new Date(user.trial_started_at)
    : null;

  // Calculate days remaining
  let daysRemaining = 0;
  if (trialStartDate) {
    const trialEndDate = new Date(trialStartDate);
    trialEndDate.setDate(trialEndDate.getDate() + 7);
    const daysLeft = Math.ceil(
      (trialEndDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );
    daysRemaining = Math.max(0, daysLeft);
  }

  // Calculate checks remaining
  const checksRemaining = Math.max(0, 3 - user.trial_checks_used);

  // Check if trial has expired by time or usage
  const trialExpiredByTime = daysRemaining === 0;
  const trialExpiredByUsage = checksRemaining === 0;

  // If trial has expired and user is still on trial status, update to expired
  if (
    user.subscription_status === "trial" &&
    (trialExpiredByTime || trialExpiredByUsage)
  ) {
    await supabaseAdmin
      .from("users")
      .update({ subscription_status: "expired" })
      .eq("id", user.id);
  }

  // Trial is active if subscription is active OR (trial not expired and checks remaining)
  const isTrialActive =
    user.subscription_status === "active" ||
    (daysRemaining > 0 && checksRemaining > 0);

  // Can perform check if subscription is active OR trial is active
  const canPerformCheck =
    user.subscription_status === "active" ||
    (isTrialActive && checksRemaining > 0);

  return {
    isTrialActive,
    daysRemaining,
    checksRemaining,
    canPerformCheck,
  };
}

export function formatTrialBanner(user: User): string {
  if (user.subscription_status === "active") {
    return "Pro Plan • Unlimited checks";
  }

  // For formatting, calculate locally without async call
  const now = new Date();
  const trialStartDate = user.trial_started_at
    ? new Date(user.trial_started_at)
    : null;

  let daysRemaining = 0;
  if (trialStartDate) {
    const trialEndDate = new Date(trialStartDate);
    trialEndDate.setDate(trialEndDate.getDate() + 7);
    const daysLeft = Math.ceil(
      (trialEndDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );
    daysRemaining = Math.max(0, daysLeft);
  }

  const checksRemaining = Math.max(0, 3 - user.trial_checks_used);

  if (daysRemaining === 0 || checksRemaining === 0) {
    return "Trial ended • Book a demo to continue";
  }

  return `Trial: ${user.trial_checks_used}/3 checks used • ${daysRemaining} days remaining`;
}

export interface ApiKeyValidationResult {
  valid: boolean;
  apiKey?: ApiKey;
  error?: string;
}

export async function validateApiKey(
  authHeader: string | null
): Promise<ApiKeyValidationResult> {
  if (!authHeader) {
    return { valid: false, error: "Missing Authorization header" };
  }

  // Check format: "Bearer api_nozel_..."
  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") {
    return { valid: false, error: "Invalid Authorization header format" };
  }

  const key = parts[1];
  if (!key.startsWith("api_nozel_")) {
    return { valid: false, error: "Invalid API key format" };
  }

  // Validate key exists in database
  const apiKey = await getApiKeyByKey(key);
  if (!apiKey) {
    return { valid: false, error: "Invalid or revoked API key" };
  }

  return { valid: true, apiKey };
}

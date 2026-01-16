import { supabase, supabaseAdmin } from "@/lib/supabase";
import type {
  ComplianceCheck,
  ComplianceCheckInsert,
  SubscriptionStatus,
  User,
  UserInsert,
  Violation,
  ViolationInsert,
  ViolationSeverity,
  BatchUpload,
  BatchUploadInsert,
  ApiKey,
  ApiKeyInsert,
  RateLimitTier,
  WebhookLog,
  WebhookLogInsert,
} from "@/types/database";
import crypto from "crypto";

function handleError(error: any): never {
  throw error instanceof Error ? error : new Error(JSON.stringify(error));
}

export async function getUser(userId: string): Promise<User | null> {
  const { data, error } = await supabaseAdmin
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();
  if (error) {
    if (error.code === "PGRST116") return null;
    handleError(error);
  }
  return data as User;
}

export async function createUser(data: UserInsert): Promise<User> {
  const { data: row, error } = await supabaseAdmin
    .from("users")
    .insert(data)
    .select()
    .single();
  if (error) handleError(error);
  return row as User;
}

export async function updateUser(
  userId: string,
  data: Partial<User>
): Promise<User> {
  const { data: row, error } = await supabaseAdmin
    .from("users")
    .update(data)
    .eq("id", userId)
    .select()
    .single();
  if (error) handleError(error);
  return row as User;
}

export async function incrementTrialChecks(userId: string): Promise<void> {
  const { data: existing, error: fetchError } = await supabaseAdmin
    .from("users")
    .select("trial_checks_used")
    .eq("id", userId)
    .single();

  if (fetchError) handleError(fetchError);

  const nextValue = (existing?.trial_checks_used ?? 0) + 1;
  const { error: updateError } = await supabaseAdmin
    .from("users")
    .update({ trial_checks_used: nextValue })
    .eq("id", userId);

  if (updateError) handleError(updateError);
}

export async function getApiKeyUsageStats(
  keyId: string
): Promise<{
  callsToday: number;
  callsThisMonth: number;
  lastUsed: string | null;
}> {
  // Minimal implementation using stored counters and timestamps.
  const { data, error } = await supabaseAdmin
    .from("api_keys")
    .select("api_calls_count, last_used_at")
    .eq("id", keyId)
    .single();

  if (error) handleError(error);

  const total = (data?.api_calls_count ?? 0) as number;
  const lastUsed = (data?.last_used_at ?? null) as string | null;
  // Placeholder breakdowns (enhance later with event logs)
  const callsToday = total; // if only total stored, return total for now
  const callsThisMonth = total;
  return { callsToday, callsThisMonth, lastUsed };
}

export async function updateSubscriptionStatus(
  userId: string,
  status: SubscriptionStatus
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("users")
    .update({ subscription_status: status })
    .eq("id", userId);
  if (error) handleError(error);
}

export async function createComplianceCheck(
  data: ComplianceCheckInsert
): Promise<ComplianceCheck> {
  const { data: row, error } = await supabaseAdmin
    .from("compliance_checks")
    .insert(data)
    .select()
    .single();
  if (error) handleError(error);
  return row as ComplianceCheck;
}

export async function getComplianceCheck(
  checkId: string,
  userId: string
): Promise<ComplianceCheck | null> {
  const { data, error } = await supabaseAdmin
    .from("compliance_checks")
    .select("*")
    .eq("id", checkId)
    .eq("user_id", userId)
    .single();

  if (error) {
    if (error.code === "PGRST116") return null;
    handleError(error);
  }

  return data as ComplianceCheck;
}

export async function getComplianceChecks(
  userId: string,
  limit?: number
): Promise<ComplianceCheck[]> {
  const query = supabaseAdmin
    .from("compliance_checks")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (limit) {
    query.limit(limit);
  }

  const { data, error } = await query;
  if (error) handleError(error);
  return (data ?? []) as ComplianceCheck[];
}

export async function updateComplianceCheck(
  checkId: string,
  data: Partial<ComplianceCheck>
): Promise<ComplianceCheck> {
  const { data: row, error } = await supabaseAdmin
    .from("compliance_checks")
    .update(data)
    .eq("id", checkId)
    .select()
    .single();

  if (error) handleError(error);
  return row as ComplianceCheck;
}

export async function createViolations(
  violations: ViolationInsert[]
): Promise<Violation[]> {
  if (!violations.length) return [];

  const { data, error } = await supabaseAdmin
    .from("violations")
    .insert(violations)
    .select();
  if (error) handleError(error);
  return (data ?? []) as Violation[];
}

export async function getViolationsByCheck(
  checkId: string
): Promise<Violation[]> {
  const { data, error } = await supabaseAdmin
    .from("violations")
    .select("*")
    .eq("check_id", checkId)
    .order("created_at", { ascending: false });

  if (error) handleError(error);
  return (data ?? []) as Violation[];
}

export async function getViolationStats(userId: string): Promise<{
  total: number;
  by_severity: Record<ViolationSeverity, number>;
}> {
  const totals: Record<ViolationSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };

  const { data: checks, error: checksError } = await supabaseAdmin
    .from("compliance_checks")
    .select("id")
    .eq("user_id", userId);

  if (checksError) handleError(checksError);

  const typedChecks = (checks ?? []) as Array<Pick<ComplianceCheck, "id">>;
  const checkIds = typedChecks.map((c) => c.id);
  if (!checkIds.length) return { total: 0, by_severity: totals };

  const { data: violations, error: violationsError } = await supabaseAdmin
    .from("violations")
    .select("severity")
    .in("check_id", checkIds);

  if (violationsError) handleError(violationsError);

  const typedViolations = (violations ?? []) as Array<
    Pick<Violation, "severity">
  >;

  typedViolations.forEach((v) => {
    const severity = v.severity as ViolationSeverity;
    if (totals[severity] !== undefined) {
      totals[severity] += 1;
    }
  });

  return {
    total: violations?.length ?? 0,
    by_severity: totals,
  };
}

export async function getUserStats(userId: string): Promise<{
  total_checks: number;
  total_violations: number;
  avg_compliance_score: number;
}> {
  const { data: checks, error: checksError } = await supabaseAdmin
    .from("compliance_checks")
    .select("id, compliance_score")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (checksError) handleError(checksError);

  const typedChecks = (checks ?? []) as Array<
    Pick<ComplianceCheck, "id" | "compliance_score">
  >;

  const totalChecks = typedChecks.length;
  const scores = typedChecks
    .map((c) => c.compliance_score)
    .filter((score): score is number => score !== null && score !== undefined);
  const avgScore = scores.length
    ? Number(
        (scores.reduce((sum, val) => sum + val, 0) / scores.length).toFixed(2)
      )
    : 0;

  const checkIds = typedChecks.map((c) => c.id);
  if (!checkIds.length) {
    return {
      total_checks: totalChecks,
      total_violations: 0,
      avg_compliance_score: avgScore,
    };
  }

  const { data: violations, error: violationsError } = await supabaseAdmin
    .from("violations")
    .select("id")
    .in("check_id", checkIds);

  if (violationsError) handleError(violationsError);

  return {
    total_checks: totalChecks,
    total_violations: ((violations ?? []) as Array<Pick<Violation, "id">>)
      .length,
    avg_compliance_score: avgScore,
  };
}

export async function getWeeklyUserStats(userId: string): Promise<{
  total_checks: number;
  total_violations: number;
  avg_compliance_score: number;
}> {
  // Calculate date 7 days ago
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const sevenDaysAgoISO = sevenDaysAgo.toISOString();

  const { data: checks, error: checksError } = await supabaseAdmin
    .from("compliance_checks")
    .select("id, compliance_score")
    .eq("user_id", userId)
    .gte("created_at", sevenDaysAgoISO)
    .order("created_at", { ascending: false });

  if (checksError) handleError(checksError);

  const typedChecks = (checks ?? []) as Array<
    Pick<ComplianceCheck, "id" | "compliance_score">
  >;

  const totalChecks = typedChecks.length;
  const scores = typedChecks
    .map((c) => c.compliance_score)
    .filter((score): score is number => score !== null && score !== undefined);
  const avgScore = scores.length
    ? Number(
        (scores.reduce((sum, val) => sum + val, 0) / scores.length).toFixed(2)
      )
    : 0;

  const checkIds = typedChecks.map((c) => c.id);
  if (!checkIds.length) {
    return {
      total_checks: totalChecks,
      total_violations: 0,
      avg_compliance_score: avgScore,
    };
  }

  const { data: violations, error: violationsError } = await supabaseAdmin
    .from("violations")
    .select("id")
    .in("check_id", checkIds);

  if (violationsError) handleError(violationsError);

  return {
    total_checks: totalChecks,
    total_violations: ((violations ?? []) as Array<Pick<Violation, "id">>)
      .length,
    avg_compliance_score: avgScore,
  };
}

export async function getWeeklyViolationStats(userId: string): Promise<{
  total: number;
  by_severity: Record<ViolationSeverity, number>;
}> {
  const totals: Record<ViolationSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };

  // Calculate date 7 days ago
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const sevenDaysAgoISO = sevenDaysAgo.toISOString();

  const { data: checks, error: checksError } = await supabaseAdmin
    .from("compliance_checks")
    .select("id")
    .eq("user_id", userId)
    .gte("created_at", sevenDaysAgoISO);

  if (checksError) handleError(checksError);

  const typedChecks = (checks ?? []) as Array<Pick<ComplianceCheck, "id">>;
  const checkIds = typedChecks.map((c) => c.id);
  if (!checkIds.length) return { total: 0, by_severity: totals };

  const { data: violations, error: violationsError } = await supabaseAdmin
    .from("violations")
    .select("severity")
    .in("check_id", checkIds);

  if (violationsError) handleError(violationsError);

  const typedViolations = (violations ?? []) as Array<
    Pick<Violation, "severity">
  >;

  typedViolations.forEach((v) => {
    const severity = v.severity as ViolationSeverity;
    if (totals[severity] !== undefined) {
      totals[severity] += 1;
    }
  });

  return {
    total: violations?.length ?? 0,
    by_severity: totals,
  };
}

export async function createBatchUpload(
  data: BatchUploadInsert
): Promise<BatchUpload> {
  const { data: row, error } = await supabaseAdmin
    .from("batch_uploads")
    .insert(data)
    .select()
    .single();
  if (error) handleError(error);
  return row as BatchUpload;
}

export async function updateBatchUpload(
  batchId: string,
  data: Partial<BatchUpload>
): Promise<BatchUpload> {
  const { data: row, error } = await supabaseAdmin
    .from("batch_uploads")
    .update(data)
    .eq("id", batchId)
    .select()
    .single();
  if (error) handleError(error);
  return row as BatchUpload;
}

export async function getBatchUpload(
  batchId: string,
  userId: string
): Promise<BatchUpload | null> {
  const { data, error } = await supabaseAdmin
    .from("batch_uploads")
    .select("*")
    .eq("id", batchId)
    .eq("user_id", userId)
    .single();
  if (error) {
    if (error.code === "PGRST116") return null;
    handleError(error);
  }
  return data as BatchUpload;
}

export async function getComplianceChecksByBatch(
  batchId: string,
  userId: string
): Promise<ComplianceCheck[]> {
  const { data, error } = await supabaseAdmin
    .from("compliance_checks")
    .select("*")
    .eq("batch_id", batchId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) handleError(error);
  return (data ?? []) as ComplianceCheck[];
}

// Generate cryptographically secure API key
export function generateApiKey(): string {
  const prefix = "api_nozel_";
  const randomBytes = crypto.randomBytes(32).toString("hex");
  return `${prefix}${randomBytes}`;
}

// Create new API key
export async function createApiKey(
  userId: string,
  name: string,
  rateLimitTier: RateLimitTier = "free",
  webhookUrl?: string | null
): Promise<ApiKey> {
  const key = generateApiKey();
  const data: ApiKeyInsert = {
    user_id: userId,
    key,
    name,
    rate_limit_tier: rateLimitTier,
    api_calls_count: 0,
    last_used_at: null,
    webhook_url: webhookUrl ?? null,
  };

  const { data: row, error } = await supabaseAdmin
    .from("api_keys")
    .insert(data)
    .select()
    .single();

  if (error) handleError(error);
  return row as ApiKey;
}

// Get all API keys for a user
export async function getApiKeys(userId: string): Promise<ApiKey[]> {
  const { data, error } = await supabaseAdmin
    .from("api_keys")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) handleError(error);
  return (data ?? []) as ApiKey[];
}

// Get API key by key string (for validation)
export async function getApiKeyByKey(key: string): Promise<ApiKey | null> {
  const { data, error } = await supabaseAdmin
    .from("api_keys")
    .select("*")
    .eq("key", key)
    .single();

  if (error) {
    if ((error as any).code === "PGRST116") return null;
    handleError(error);
  }

  return data as ApiKey;
}

// Revoke (delete) API key
export async function revokeApiKey(
  keyId: string,
  userId: string
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("api_keys")
    .delete()
    .eq("id", keyId)
    .eq("user_id", userId);

  if (error) handleError(error);
}

// Update last_used_at timestamp
export async function updateApiKeyLastUsed(keyId: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from("api_keys")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", keyId);

  if (error) handleError(error);
}

// Increment API call count
export async function incrementApiCallCount(keyId: string): Promise<void> {
  // Atomic increment via RPC to avoid race conditions under concurrent requests.
  // Expects a Postgres function `increment_api_key_usage(key_id uuid)` that performs:
  //   UPDATE public.api_keys SET api_calls_count = api_calls_count + 1, last_used_at = now() WHERE id = key_id;
  const { error } = await supabaseAdmin.rpc("increment_api_key_usage", {
    key_id: keyId,
  });
  if (error) handleError(error);
}

export async function updateApiKeyWebhookUrl(
  keyId: string,
  userId: string,
  webhookUrl: string | null
): Promise<ApiKey> {
  const { data: row, error } = await supabaseAdmin
    .from("api_keys")
    .update({ webhook_url: webhookUrl })
    .eq("id", keyId)
    .eq("user_id", userId)
    .select()
    .single();
  if (error) handleError(error);
  return row as ApiKey;
}

export async function createWebhookLog(
  data: WebhookLogInsert
): Promise<WebhookLog> {
  const { data: row, error } = await supabaseAdmin
    .from("webhook_logs")
    .insert(data)
    .select()
    .single();
  if (error) handleError(error);
  return row as WebhookLog;
}

export async function updateWebhookLog(
  logId: string,
  data: Partial<WebhookLog>
): Promise<WebhookLog> {
  const { data: row, error } = await supabaseAdmin
    .from("webhook_logs")
    .update(data)
    .eq("id", logId)
    .select()
    .single();
  if (error) handleError(error);
  return row as WebhookLog;
}

export async function getWebhookLogsByApiKey(
  apiKeyId: string,
  limit = 10
): Promise<WebhookLog[]> {
  const { data, error } = await supabaseAdmin
    .from("webhook_logs")
    .select("*")
    .eq("api_key_id", apiKeyId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) handleError(error);
  return (data ?? []) as WebhookLog[];
}

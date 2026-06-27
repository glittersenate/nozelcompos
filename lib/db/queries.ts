import { supabase } from "@/lib/supabase";
import { supabaseAdmin } from "@/lib/supabase-admin";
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
  AnalysisCache,
  AnalysisCacheInsert,
  CompliancePattern,
  CompliancePatternInsert,
  TempUpload,
  TempUploadInsert,
  CorrectionFile,
  CorrectionFileInsert,
  CopilotAction,
  CopilotActionInsert,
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
    console.error("[getUser] supabase error:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
      userId,
    });
    handleError(error);
  }
  return data as User;
}

export async function createUser(data: UserInsert): Promise<User> {
  // Try to upsert the user with ignoreDuplicates keyed on id.
  // The onConflict only fires on the `id` column, so a brand-new email
  // is inserted normally. If the email already exists in the table
  // (e.g. the user previously had a different Clerk ID and we lost the
  // original `users` row during the Supabase pause), Postgres still
  // raises 23505 on the `users_email_key` unique index — we handle that
  // in the reconciliation branch below.
  const { error } = await supabaseAdmin
    .from("users")
    .upsert(data, { onConflict: "id", ignoreDuplicates: true });

  if (error) {
    console.error("[createUser] upsert error:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
      userId: data.id,
      email: data.email,
    });
  }

  // Happy path: upsert succeeded, fetch and return the live record.
  if (!error) {
    const user = await getUser(data.id);
    if (user) {
      return user;
    }
    throw new Error("User not found after upsert");
  }

  // Conflict path: 23505 (unique violation) usually means the email is
  // already in the `users` table under a different Clerk ID. Find the
  // existing row and reconcile so the new Clerk ID owns the record.
  if (error.code === "23505" || error.code === "PGRST116") {
    console.warn("[createUser] reconciling by email:", data.email);
    const { data: existingUser, error: fetchError } = await supabaseAdmin
      .from("users")
      .select()
      .eq("email", data.email)
      .single();

    if (!fetchError && existingUser) {
      // Same Clerk ID — return the row as-is. The caller will overwrite
      // mutable fields on next mutation if needed.
      if (existingUser.id === data.id) {
        return existingUser as User;
      }

      // Different Clerk ID — the user previously existed with a stale
      // ID. Update the existing row in place to adopt the new Clerk ID
      // and refresh trial state. This is atomic (single statement) and
      // avoids the delete+insert race that lost the row in the past.
      const { data: updated, error: updateError } = await supabaseAdmin
        .from("users")
        .update({
          id: data.id,
          name: data.name,
          trial_started_at: data.trial_started_at,
          trial_checks_used: data.trial_checks_used,
          subscription_status: data.subscription_status,
          email_notifications_enabled: data.email_notifications_enabled,
        })
        .eq("id", existingUser.id)
        .select()
        .single();

      if (updateError) {
        console.error("[createUser] reconcile update error:", {
          code: updateError.code,
          message: updateError.message,
          details: updateError.details,
        });
        handleError(updateError);
      }

      if (updated) {
        return updated as User;
      }

      // Fallback: re-fetch by the new ID in case RLS hid the updated row.
      const newUser = await getUser(data.id);
      if (newUser) {
        return newUser;
      }
      throw new Error("User not found after ID reconciliation");
    }
  }

  // Anything else is unrecoverable — surface it.
  handleError(error);
  throw error;
}

export interface Invitation {
  id: string;
  email: string;
  invited_by: string;
  invited_at: string;
  status: 'pending' | 'activated';
  activated_at: string | null;
  created_at: string;
}

export async function createInvitation(
  email: string,
  invitedBy: string,
): Promise<Invitation> {
  const normalizedEmail = email.toLowerCase().trim();
  const { data, error } = await supabaseAdmin
    .from("invitations")
    .insert({
      email: normalizedEmail,
      invited_by: invitedBy,
      status: "pending",
    })
    .select()
    .single();

  if (error) {
    handleError(error);
  }
  return data as Invitation;
}

export async function getInvitation(email: string): Promise<Invitation | null> {
  const normalizedEmail = email.toLowerCase().trim();
  const { data, error } = await supabaseAdmin
    .from("invitations")
    .select("*")
    .eq("email", normalizedEmail)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return null;
    }
    handleError(error);
  }
  return data as Invitation;
}

export async function activateInvitation(email: string): Promise<void> {
  const normalizedEmail = email.toLowerCase().trim();
  const { error } = await supabaseAdmin
    .from("invitations")
    .update({
      status: "activated",
      activated_at: new Date().toISOString(),
    })
    .eq("email", normalizedEmail);

  if (error) {
    handleError(error);
  }
}

export async function updateUser(
  userId: string,
  data: Partial<User>,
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

export async function getApiKeyUsageStats(keyId: string): Promise<{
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
  status: SubscriptionStatus,
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("users")
    .update({ subscription_status: status })
    .eq("id", userId);
  if (error) handleError(error);
}

export async function createComplianceCheck(
  data: ComplianceCheckInsert,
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
  userId: string,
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
  limit?: number,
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

/**
 * Narrow summary variant of `getComplianceChecks` for list pages
 * that don't need the per-row JSON blobs (`raw_data`, `violations`,
 * `phase_details`). Those columns can carry KBs of JSON per row,
 * so selecting `*` for a 5-row recent list wastes ~10x the bandwidth.
 *
 * The results page and batch page still need the full row — they
 * call `getComplianceChecks` instead.
 */
export async function getRecentChecks(
  userId: string,
  limit?: number,
): Promise<
  Array<
    Pick<
      ComplianceCheck,
      | "id"
      | "user_id"
      | "file_name"
      | "total_employees"
      | "compliance_score"
      | "batch_id"
      | "created_at"
    >
  >
> {
  const query = supabaseAdmin
    .from("compliance_checks")
    .select(
      "id, user_id, file_name, total_employees, compliance_score, batch_id, created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (limit) {
    query.limit(limit);
  }

  const { data, error } = await query;
  if (error) handleError(error);
  return (data ?? []) as any;
}

export async function updateComplianceCheck(
  checkId: string,
  data: Partial<ComplianceCheck>,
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
  violations: ViolationInsert[],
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
  checkId: string,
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
  avg_risk_score: number | null;
}> {
  const { data: checks, error: checksError } = await supabaseAdmin
    .from("compliance_checks")
    .select("id, compliance_score, risk_score")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (checksError) handleError(checksError);

  const typedChecks = (checks ?? []) as Array<
    Pick<ComplianceCheck, "id" | "compliance_score" | "risk_score">
  >;

  const totalChecks = typedChecks.length;
  const scores = typedChecks
    .map((c) => c.compliance_score)
    .filter((score): score is number => score !== null && score !== undefined);
  const avgScore = scores.length
    ? Number(
        (scores.reduce((sum, val) => sum + val, 0) / scores.length).toFixed(2),
      )
    : 0;

  const riskScores = typedChecks
    .map((c) => c.risk_score)
    .filter((score): score is number => score !== null && score !== undefined);
  const avgRiskScore = riskScores.length
    ? Number(
        (
          riskScores.reduce((sum, val) => sum + val, 0) / riskScores.length
        ).toFixed(2),
      )
    : null;

  const checkIds = typedChecks.map((c) => c.id);
  if (!checkIds.length) {
    return {
      total_checks: totalChecks,
      total_violations: 0,
      avg_compliance_score: avgScore,
      avg_risk_score: avgRiskScore,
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
    avg_risk_score: avgRiskScore,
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
        (scores.reduce((sum, val) => sum + val, 0) / scores.length).toFixed(2),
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
  data: BatchUploadInsert,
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
  data: Partial<BatchUpload>,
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
  userId: string,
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
  userId: string,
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

export async function getViolationsByBatch(
  batchId: string,
  userId: string,
): Promise<Violation[]> {
  const checks = await getComplianceChecksByBatch(batchId, userId);
  const checkIds = checks.map((c) => c.id);
  if (!checkIds.length) return [];

  const { data, error } = await supabaseAdmin
    .from("violations")
    .select("*")
    .in("check_id", checkIds)
    .order("created_at", { ascending: false });

  if (error) handleError(error);
  return (data ?? []) as Violation[];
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
  webhookUrl?: string | null,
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
  userId: string,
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
  webhookUrl: string | null,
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
  data: WebhookLogInsert,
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
  data: Partial<WebhookLog>,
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
  limit = 10,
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

// Analysis Cache Functions

export async function getCachedAnalysis(
  userId: string,
  fingerprint: string,
): Promise<AnalysisCache | null> {
  const { data, error } = await supabaseAdmin
    .from("analysis_cache")
    .select("*")
    .eq("user_id", userId)
    .eq("employee_fingerprint", fingerprint)
    .single();

  if (error) {
    if (error.code === "PGRST116") return null;
    handleError(error);
  }

  return data as AnalysisCache;
}

export async function setCachedAnalysis(
  data: AnalysisCacheInsert,
): Promise<AnalysisCache> {
  const { data: row, error } = await supabaseAdmin
    .from("analysis_cache")
    .insert(data)
    .select()
    .single();

  if (error) {
    // Handle unique constraint violation by updating existing entry
    if (error.code === "23505") {
      const { data: updated, error: updateError } = await supabaseAdmin
        .from("analysis_cache")
        .update(data)
        .eq("user_id", data.user_id)
        .eq("employee_fingerprint", data.employee_fingerprint)
        .select()
        .single();

      if (updateError) handleError(updateError);
      return updated as AnalysisCache;
    }
    handleError(error);
  }

  return row as AnalysisCache;
}

export async function invalidateCacheForEmployee(
  userId: string,
  fingerprint: string,
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("analysis_cache")
    .delete()
    .eq("user_id", userId)
    .eq("employee_fingerprint", fingerprint);

  if (error) handleError(error);
}

export async function getCacheStats(userId: string): Promise<{
  totalEntries: number;
  rulesBased: number;
  aiBased: number;
}> {
  const { data, error } = await supabaseAdmin
    .from("analysis_cache")
    .select("checked_by")
    .eq("user_id", userId);

  if (error) handleError(error);

  const entries = (data ?? []) as Pick<AnalysisCache, "checked_by">[];
  const rulesBased = entries.filter((e) => e.checked_by === "rules").length;
  const aiBased = entries.filter((e) => e.checked_by === "ai").length;

  return {
    totalEntries: entries.length,
    rulesBased,
    aiBased,
  };
}
// ===== COMPLIANCE PATTERNS =====

export async function createCompliancePattern(
  data: CompliancePatternInsert,
): Promise<CompliancePattern> {
  const { data: row, error } = await supabaseAdmin
    .from("compliance_patterns")
    .upsert(
      {
        ...data,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "user_id,pattern_signature",
      },
    )
    .select()
    .single();

  if (error) handleError(error);
  return row as CompliancePattern;
}

export async function getCompliancePattern(
  userId: string,
  signature: string,
): Promise<CompliancePattern | null> {
  const { data, error } = await supabaseAdmin
    .from("compliance_patterns")
    .select("*")
    .eq("user_id", userId)
    .eq("pattern_signature", signature)
    .single();

  if (error) {
    if (error.code === "PGRST116") return null;
    handleError(error);
  }
  return data as CompliancePattern;
}

export async function updateCompliancePattern(
  userId: string,
  signature: string,
  data: Partial<CompliancePattern>,
): Promise<CompliancePattern> {
  const { data: row, error } = await supabaseAdmin
    .from("compliance_patterns")
    .update({
      ...data,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .eq("pattern_signature", signature)
    .select()
    .single();

  if (error) handleError(error);
  return row as CompliancePattern;
}

export async function getHighConfidencePatternsQuery(
  userId: string,
  minAccuracy: number = 95,
  minOccurrences: number = 50,
): Promise<CompliancePattern[]> {
  const { data, error } = await supabaseAdmin
    .from("compliance_patterns")
    .select("*")
    .eq("user_id", userId)
    .gte("accuracy_rate", minAccuracy)
    .gte("occurrence_count", minOccurrences)
    .order("accuracy_rate", { ascending: false })
    .order("occurrence_count", { ascending: false })
    .limit(1000);

  if (error) handleError(error);
  return (data ?? []) as CompliancePattern[];
}

export async function getPatternStats(userId: string): Promise<{
  totalPatterns: number;
  highConfidencePatterns: number;
  avgAccuracy: number;
}> {
  // Get total patterns
  const { data: allPatterns, error: allError } = await supabaseAdmin
    .from("compliance_patterns")
    .select("accuracy_rate", { count: "exact" })
    .eq("user_id", userId);

  if (allError) handleError(allError);

  const totalPatterns = allPatterns?.length ?? 0;

  // Get high confidence patterns
  const { data: highConfidenceData, error: highError } = await supabaseAdmin
    .from("compliance_patterns")
    .select("*", { count: "exact" })
    .eq("user_id", userId)
    .gte("accuracy_rate", 95)
    .gte("occurrence_count", 50);

  if (highError) handleError(highError);

  const highConfidencePatterns = highConfidenceData?.length ?? 0;

  // Calculate average accuracy
  const avgAccuracy =
    totalPatterns > 0
      ? (allPatterns ?? []).reduce((sum, p) => sum + p.accuracy_rate, 0) /
        totalPatterns
      : 0;

  return {
    totalPatterns,
    highConfidencePatterns,
    avgAccuracy: Number(avgAccuracy.toFixed(2)),
  };
}

// Temp Uploads Functions

export async function createTempUpload(
  data: TempUploadInsert,
): Promise<TempUpload> {
  const { data: row, error } = await supabaseAdmin
    .from("temp_uploads")
    .insert(data)
    .select()
    .single();
  if (error) handleError(error);
  return row as TempUpload;
}

export async function getTempUpload(
  uploadId: string,
  userId: string,
): Promise<TempUpload | null> {
  const { data, error } = await supabaseAdmin
    .from("temp_uploads")
    .select("*")
    .eq("id", uploadId)
    .eq("user_id", userId)
    .single();
  if (error) {
    if (error.code === "PGRST116") return null;
    handleError(error);
  }
  return data as TempUpload;
}

export async function updateTempUpload(
  uploadId: string,
  data: Partial<TempUploadInsert>,
): Promise<TempUpload> {
  const { data: row, error } = await supabaseAdmin
    .from("temp_uploads")
    .update(data)
    .eq("id", uploadId)
    .select()
    .single();
  if (error) handleError(error);
  return row as TempUpload;
}

export async function deleteTempUpload(
  uploadId: string,
  userId: string,
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("temp_uploads")
    .delete()
    .eq("id", uploadId)
    .eq("user_id", userId);
  if (error) handleError(error);
}

export async function cleanupExpiredTempUploads(): Promise<void> {
  const { error } = await supabaseAdmin
    .from("temp_uploads")
    .delete()
    .lt("expires_at", new Date().toISOString());
  if (error) handleError(error);
}

// ─── Correction Files Functions ───────────────────────────────────────────────

export async function createCorrectionFile(
  data: CorrectionFileInsert,
): Promise<CorrectionFile> {
  const { data: row, error } = await supabaseAdmin
    .from("correction_files")
    .insert(data)
    .select()
    .single();
  if (error) handleError(error);
  const typed = row as CorrectionFile;
  // Supabase returns numeric columns as strings – coerce to number
  typed.total_adjustment_amount = Number(typed.total_adjustment_amount);
  return typed;
}

export async function getCorrectionFilesByCheckId(
  checkId: string,
): Promise<CorrectionFile[]> {
  const { data, error } = await supabaseAdmin
    .from("correction_files")
    .select("*")
    .eq("check_id", checkId)
    .order("downloaded_at", { ascending: false });
  if (error) handleError(error);
  // Supabase returns numeric columns as strings – coerce to number
  return ((data ?? []) as CorrectionFile[]).map((f) => ({
    ...f,
    total_adjustment_amount: Number(f.total_adjustment_amount),
  }));
}

export async function getPayrollSystemStats(userId: string): Promise<{
  total_downloads: number;
  by_system: Record<string, number>;
  most_used_system: string | null;
}> {
  // Get all checks for user
  const { data: checks, error: checksError } = await supabaseAdmin
    .from("compliance_checks")
    .select("id")
    .eq("user_id", userId);

  if (checksError) handleError(checksError);

  const checkIds = ((checks ?? []) as Array<Pick<ComplianceCheck, "id">>).map(
    (c) => c.id,
  );
  if (!checkIds.length) {
    return { total_downloads: 0, by_system: {}, most_used_system: null };
  }

  // Get correction files for those checks
  const { data: files, error: filesError } = await supabaseAdmin
    .from("correction_files")
    .select("payroll_system")
    .in("check_id", checkIds);

  if (filesError) handleError(filesError);

  const typedFiles = (files ?? []) as Array<
    Pick<CorrectionFile, "payroll_system">
  >;

  // Aggregate by system
  const bySystem: Record<string, number> = {};
  typedFiles.forEach((f) => {
    bySystem[f.payroll_system] = (bySystem[f.payroll_system] ?? 0) + 1;
  });

  // Find most used
  let mostUsed: string | null = null;
  let maxCount = 0;
  Object.entries(bySystem).forEach(([system, count]) => {
    if (count > maxCount) {
      maxCount = count;
      mostUsed = system;
    }
  });

  return {
    total_downloads: typedFiles.length,
    by_system: bySystem,
    most_used_system: mostUsed,
  };
}

export async function getGlobalPayrollSystemStats(): Promise<{
  total_downloads: number;
  by_system: Record<string, number>;
  recent_downloads: Array<{
    payroll_system: string;
    total_corrections: number;
    total_adjustment_amount: number;
    downloaded_at: string;
  }>;
}> {
  // Get all correction files
  const { data: files, error } = await supabaseAdmin
    .from("correction_files")
    .select(
      "payroll_system, total_corrections, total_adjustment_amount, downloaded_at",
    )
    .order("downloaded_at", { ascending: false })
    .limit(100);

  if (error) handleError(error);

  // Supabase returns numeric columns as strings – coerce to number
  const typedFiles = (
    (files ?? []) as Array<
      Pick<
        CorrectionFile,
        | "payroll_system"
        | "total_corrections"
        | "total_adjustment_amount"
        | "downloaded_at"
      >
    >
  ).map((f) => ({
    ...f,
    total_adjustment_amount: Number(f.total_adjustment_amount),
  }));

  // Aggregate by system
  const bySystem: Record<string, number> = {};
  typedFiles.forEach((f) => {
    bySystem[f.payroll_system] = (bySystem[f.payroll_system] ?? 0) + 1;
  });

  return {
    total_downloads: typedFiles.length,
    by_system: bySystem,
    recent_downloads: typedFiles.slice(0, 10),
  };
}

/**
 * Create a new copilot action record
 */
export async function createCopilotAction(
  data: CopilotActionInsert,
): Promise<CopilotAction> {
  const { data: record, error } = await supabaseAdmin
    .from("copilot_actions")
    .insert(data)
    .select()
    .single();

  if (error) handleError(error);
  return record as CopilotAction;
}

/**
 * Update a copilot action record
 */
export async function updateCopilotAction(
  actionId: string,
  data: Partial<CopilotAction>,
): Promise<CopilotAction> {
  const { data: record, error } = await supabaseAdmin
    .from("copilot_actions")
    .update(data)
    .eq("id", actionId)
    .select()
    .single();

  if (error) handleError(error);
  return record as CopilotAction;
}

/**
 * Get copilot actions by user
 */
export async function getCopilotActionsByUser(
  userId: string,
  limit?: number,
): Promise<CopilotAction[]> {
  let query = supabaseAdmin
    .from("copilot_actions")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (limit) {
    query = query.limit(limit);
  }

  const { data, error } = await query;

  if (error) handleError(error);
  return (data ?? []) as CopilotAction[];
}

/**
 * Get a single copilot action by ID
 */
export async function getCopilotAction(
  actionId: string,
): Promise<CopilotAction | null> {
  const { data, error } = await supabaseAdmin
    .from("copilot_actions")
    .select("*")
    .eq("id", actionId)
    .single();

  if (error) {
    if (error.code === "PGRST116") return null;
    handleError(error);
  }

  return data as CopilotAction;
}

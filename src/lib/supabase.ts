import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      "Supabase environment variables are missing. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }
  client = createClient(url, anonKey);
  return client;
}

/**
 * Lazy anon client (respects RLS). Initialization is deferred to first use so
 * builds and local exploration don't require secrets to be present at import.
 */
export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const resolved = getClient();
    const value = (resolved as unknown as Record<string | symbol, unknown>)[prop];
    return typeof value === "function" ? value.bind(resolved) : value;
  },
});

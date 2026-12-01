/**
 * The one service-role Supabase client for hub server code.
 *
 * Service role bypasses RLS: server-only, never import in client components.
 * Until 2026-11-30 seven modules built their own copy; they now call one of
 * these two, keeping the behaviour each had:
 *
 * - `createAdminSupabaseClient()` returns null when unconfigured, for callers
 *   with a fallback (local-only storage, a "not configured" page).
 * - `requireAdminSupabaseClient()` throws, for callers where a missing key must
 *   not pass for an empty result (tables with RLS and no policies read as empty).
 *
 * The environment is read on every call, so a key set after import still counts.
 * `NEXT_PUBLIC_SUPABASE_URL` is accepted when `SUPABASE_URL` is unset; the two
 * hold the same value (.env.example).
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function adminConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

export function isAdminSupabaseConfigured(): boolean {
  return adminConfig() !== null;
}

export function createAdminSupabaseClient(): SupabaseClient | null {
  const config = adminConfig();
  if (!config) return null;
  return createClient(config.url, config.key, {
    // Server-side: no browser session to persist or refresh.
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function requireAdminSupabaseClient(): SupabaseClient {
  const client = createAdminSupabaseClient();
  if (!client) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");
  }
  return client;
}

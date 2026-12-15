import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env, supabaseAdminConfigured, supabaseConfigured } from "../config/env.js";

let adminClient: SupabaseClient | null = null;
let publicClient: SupabaseClient | null = null;

/**
 * Service-role Supabase client (bypasses RLS — use only for trusted backend operations
 * like seeding, AI telemetry, or verified admin actions).
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (!supabaseAdminConfigured) {
    throw new Error("Supabase admin credentials (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) are not configured.");
  }
  if (!adminClient) {
    adminClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return adminClient;
}

/**
 * Anonymous Supabase client (subject to RLS).
 */
export function getSupabasePublic(): SupabaseClient {
  if (!supabaseConfigured) {
    throw new Error("Supabase public credentials (SUPABASE_URL, SUPABASE_ANON_KEY) are not configured.");
  }
  if (!publicClient) {
    publicClient = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return publicClient;
}

/**
 * User-scoped Supabase client using the caller's Bearer JWT so PostgreSQL RLS
 * enforces row ownership automatically.
 */
export function getSupabaseForUser(accessToken: string): SupabaseClient {
  if (!supabaseConfigured) {
    throw new Error("Supabase credentials are not configured.");
  }
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  });
}

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only elevated Supabase client for trusted backend & worker operations
 * (payment event processing, scheduled hold release, outbox delivery).
 * Never imports browser cookies or shares a shopper session.
 */
export function hasServiceRoleKey(): boolean {
  if (typeof window !== "undefined") return false;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  return (
    key.length > 20 &&
    !key.startsWith("replace-with-") &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim())
  );
}

export function createServiceRoleSupabaseClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("Service-role Supabase client cannot be used in the browser.");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceKey || serviceKey.startsWith("replace-with-")) {
    throw new Error(
      "Missing server-only SUPABASE_SERVICE_ROLE_KEY for trusted backend operations.",
    );
  }

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

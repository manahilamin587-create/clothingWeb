import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface StoreSettings {
  id: string;
  announcement_bar: string;
  hero_kicker: string;
  hero_title: string;
  hero_subtitle: string;
  hero_body: string;
  checkout_paused: boolean;
  checkout_pause_reason: string;
  updated_at: string;
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  id: "default",
  announcement_bar: "Demo store · Test orders only",
  hero_kicker: "Lahore Ready-to-Wear",
  hero_title: "The Summer Loom",
  hero_subtitle: "Cut for quiet warmth.",
  hero_body: "Light cotton kurtas and matching sets for warmer days.",
  checkout_paused: false,
  checkout_pause_reason: "",
  updated_at: "2026-01-01T00:00:00.000Z",
};

/**
 * Display-safe settings loader for storefront copy.
 */
export async function fetchStoreSettings(): Promise<StoreSettings> {
  const strict = await fetchStoreSettingsStrict();
  return strict.ok ? strict.settings : DEFAULT_STORE_SETTINGS;
}

/**
 * Fail-closed settings loader for checkout and order write boundaries (Task 5.5).
 * Never silently falls back to checkout_paused = false if settings cannot be loaded.
 */
export async function fetchStoreSettingsStrict(): Promise<
  { ok: true; settings: StoreSettings } | { ok: false; error: string }
> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("store_settings")
      .select(
        "id, announcement_bar, hero_kicker, hero_title, hero_subtitle, hero_body, checkout_paused, checkout_pause_reason, updated_at",
      )
      .eq("id", "default")
      .maybeSingle();

    if (error || !data) {
      return {
        ok: false,
        error: "Store operational settings could not be verified.",
      };
    }

    return { ok: true, settings: data as StoreSettings };
  } catch {
    return {
      ok: false,
      error: "Store operational settings are temporarily unreachable.",
    };
  }
}

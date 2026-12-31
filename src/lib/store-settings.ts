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
  announcement_bar: "Demo Store · Test Orders Only · Free delivery PKR 7,000+",
  hero_kicker: "Lahore Ready-to-Wear · Collection 01",
  hero_title: "The Summer Loom",
  hero_subtitle: "Cut for quiet warmth.",
  hero_body:
    "Small-batch kurtas, two-piece sets, shirts, and tailored trousers woven in breathable cotton, lawn, cambric, and linen. Sized clearly from S to L with per-size stock and straightforward cash on delivery.",
  checkout_paused: false,
  checkout_pause_reason: "",
  updated_at: "2026-01-01T00:00:00.000Z",
};

export async function fetchStoreSettings(): Promise<StoreSettings> {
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
      return DEFAULT_STORE_SETTINGS;
    }
    return data as StoreSettings;
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

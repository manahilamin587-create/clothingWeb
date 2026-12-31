import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { formatPkr } from "@/lib/pricing";

export interface PublicShippingRule {
  city: string;
  feePkr: number;
  freeThresholdPkr: number;
  estimatedDays: string;
}

export interface PublicActiveCoupon {
  code: string;
  percentage: number;
}

export interface PublicStoreRules {
  shippingRules: PublicShippingRule[];
  supportedCities: string[];
  uniformFeePkr: number | null;
  uniformFreeThresholdPkr: number | null;
  deliverySummary: string;
  activePromo: PublicActiveCoupon | null;
}

export function summarizePublicRules(
  shippingRules: PublicShippingRule[],
  activeCoupons: PublicActiveCoupon[],
): PublicStoreRules {
  const supportedCities = shippingRules.map((r) => r.city);

  let uniformFeePkr: number | null = null;
  let uniformFreeThresholdPkr: number | null = null;
  let deliverySummary = "Delivery calculated at checkout";

  if (shippingRules.length > 0) {
    const fees = new Set(shippingRules.map((r) => r.feePkr));
    const thresholds = new Set(shippingRules.map((r) => r.freeThresholdPkr));
    if (fees.size === 1 && thresholds.size === 1) {
      uniformFeePkr = shippingRules[0].feePkr;
      uniformFreeThresholdPkr = shippingRules[0].freeThresholdPkr;
      deliverySummary =
        uniformFeePkr === 0
          ? "Free delivery on all supported cities"
          : `${formatPkr(uniformFeePkr)} delivery · Free at ${formatPkr(uniformFreeThresholdPkr)}+`;
    }
  }

  return {
    shippingRules,
    supportedCities,
    uniformFeePkr,
    uniformFreeThresholdPkr,
    deliverySummary,
    activePromo: activeCoupons[0] ?? null,
  };
}

const loadPublicStoreRulesCached = unstable_cache(
  async (): Promise<PublicStoreRules> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!url || !key) {
      return summarizePublicRules([], []);
    }

    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const nowIso = new Date().toISOString();

    const [shipRes, couponRes] = await Promise.all([
      supabase
        .from("shipping_rules")
        .select("city, fee_pkr, free_threshold_pkr, estimated_days, enabled")
        .eq("enabled", true)
        .order("city", { ascending: true }),
      supabase
        .from("coupons")
        .select("code, percentage, starts_at, ends_at, enabled")
        .eq("enabled", true)
        .lte("starts_at", nowIso)
        .order("code", { ascending: true }),
    ]);

    const shippingRules: PublicShippingRule[] = (shipRes.data ?? []).map((r) => ({
      city: r.city,
      feePkr: r.fee_pkr,
      freeThresholdPkr: r.free_threshold_pkr,
      estimatedDays: r.estimated_days,
    }));

    const nowMs = Date.now();
    const activeCoupons: PublicActiveCoupon[] = (couponRes.data ?? [])
      .filter((c) => !c.ends_at || Date.parse(c.ends_at) > nowMs)
      .map((c) => ({ code: c.code, percentage: c.percentage }));

    return summarizePublicRules(shippingRules, activeCoupons);
  },
  ["public-store-rules"],
  { revalidate: 30, tags: ["store-rules"] },
);

/**
 * Fetches live enabled shipping rules and currently active promotions from PostgreSQL
 * (cached with tag "store-rules" and immediately invalidated on admin edits).
 */
export async function fetchPublicStoreRules(): Promise<PublicStoreRules> {
  try {
    return await loadPublicStoreRulesCached();
  } catch {
    return {
      shippingRules: [],
      supportedCities: [],
      uniformFeePkr: null,
      uniformFreeThresholdPkr: null,
      deliverySummary: "Delivery calculated at checkout",
      activePromo: null,
    };
  }
}

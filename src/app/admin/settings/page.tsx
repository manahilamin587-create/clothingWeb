import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireStaffPage } from "@/lib/auth";
import { fetchStoreSettings } from "@/lib/store-settings";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AdminSettingsClient } from "@/components/admin-settings-client";

export const metadata: Metadata = {
  title: "Admin Settings & Promotions",
  description: "Manage shipping rules, promo codes, home copy, and incident controls.",
  robots: { index: false, follow: false },
};

async function AdminSettingsContent() {
  await requireStaffPage();
  const supabase = await createServerSupabaseClient();

  const [shippingRes, couponsRes, settings, auditRes] = await Promise.all([
    supabase
      .from("shipping_rules")
      .select("city, fee_pkr, free_threshold_pkr, estimated_days, enabled")
      .order("city", { ascending: true }),
    supabase
      .from("coupons")
      .select("code, percentage, starts_at, ends_at, enabled")
      .order("code", { ascending: true }),
    fetchStoreSettings(),
    supabase
      .from("audit_logs")
      .select("id, action, entity_type, entity_id, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
            Staff Operations · Rules &amp; Storefront Copy
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-plum">
            Promotions &amp; Settings
          </h1>
          <p className="mt-1 text-sm text-muted">
            Configure delivery fees, promo dates (PKT display / UTC storage),
            home copy, and emergency checkout controls.
          </p>
        </div>

        <Link
          href="/admin"
          className="inline-flex h-10 items-center justify-center rounded-md border border-hairline bg-cream px-4 text-sm font-medium text-ink hover:border-plum"
        >
          ← Owner Dashboard
        </Link>
      </div>

      <AdminSettingsClient
        shippingRules={shippingRes.data ?? []}
        coupons={couponsRes.data ?? []}
        storeSettings={settings}
        auditLogs={auditRes.data ?? []}
      />
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-cream" />}
      >
        <AdminSettingsContent />
      </Suspense>
    </div>
  );
}

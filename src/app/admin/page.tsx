import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireStaffPage } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Owner Dashboard",
  description: "Protected Loom & Petal staff operations console.",
  robots: { index: false, follow: false },
};

async function AdminDashboardContent() {
  const staff = await requireStaffPage();
  const supabase = await createServerSupabaseClient();

  const [
    { count: totalStyles },
    { count: publishedStyles },
    { count: totalSkus },
    { count: totalOrders },
  ] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("status", "published"),
    supabase.from("variants").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("id", { count: "exact", head: true }),
  ]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-plum p-6 text-ivory sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-blush">
              Protected Staff Area · Role: {staff.role}
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold">
              Loom &amp; Petal Owner Console
            </h1>
            <p className="mt-1 font-mono text-xs text-blush">{staff.user.email}</p>
          </div>
          <form action="/auth/sign-out" method="POST">
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center rounded-md bg-ivory px-5 text-sm font-semibold text-plum hover:bg-blush"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-hairline bg-cream p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Total Styles (incl. drafts)
          </p>
          <p className="mt-2 font-serif text-4xl font-semibold text-plum">
            {totalStyles ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-hairline bg-cream p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Published Styles
          </p>
          <p className="mt-2 font-serif text-4xl font-semibold text-available">
            {publishedStyles ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-hairline bg-cream p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Tracked SKUs
          </p>
          <p className="mt-2 font-serif text-4xl font-semibold text-ink">
            {totalSkus ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-hairline bg-cream p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Orders Placed
          </p>
          <p className="mt-2 font-serif text-4xl font-semibold text-plum">
            {totalOrders ?? 0}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-hairline bg-cream p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Operations Console
        </h2>
        <p className="mt-2 text-sm text-muted">
          Manage test orders, fulfillment states, COD payment collection,
          simulated online holds, local email outbox delivery, cancellations,
          and return inspections.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/admin/orders"
            className="inline-flex h-11 items-center justify-center rounded-md bg-plum px-5 text-sm font-semibold text-ivory hover:bg-plum-hover"
          >
            Open Order Queue &amp; Returns →
          </Link>
          <Link
            href="/shop"
            className="inline-flex h-11 items-center justify-center rounded-md border border-hairline bg-ivory px-5 text-sm font-medium text-ink hover:border-plum"
          >
            View public storefront
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-cream" />}>
        <AdminDashboardContent />
      </Suspense>
    </div>
  );
}

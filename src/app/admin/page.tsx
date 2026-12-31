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

  const [{ count: totalStyles }, { count: publishedStyles }, { count: totalSkus }] =
    await Promise.all([
      supabase.from("products").select("id", { count: "exact", head: true }),
      supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("status", "published"),
      supabase.from("variants").select("id", { count: "exact", head: true }),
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

      <div className="grid gap-4 sm:grid-cols-3">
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
      </div>

      <div className="rounded-xl border border-hairline bg-cream p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Staff Permissions Active
        </h2>
        <p className="mt-2 text-sm text-muted">
          Access to <code className="font-mono">/admin</code> and{" "}
          <code className="font-mono">POST /api/admin/stock</code> is enforced
          by both server-side <code className="font-mono">staff_members</code>{" "}
          verification and PostgreSQL Row-Level Security. Full order queue,
          product management, and inventory tools arrive in Phases 3 and 4.
        </p>
        <div className="mt-4">
          <Link
            href="/shop"
            className="text-sm font-semibold text-plum hover:underline"
          >
            View public storefront →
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

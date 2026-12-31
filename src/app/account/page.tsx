import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getStaffSession, requireCustomer } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "My Account",
  description: "Manage your Loom & Petal customer profile and sign out.",
};

async function AccountContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireCustomer();
  const [params, staff, supabase] = await Promise.all([
    searchParams,
    getStaffSession(),
    createServerSupabaseClient(),
  ]);

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone, default_city")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <div className="space-y-6">
      {params.error === "admin_denied" ? (
        <div
          role="alert"
          className="rounded-lg border border-alert/40 bg-alert/10 px-4 py-3 text-sm text-alert"
        >
          Access denied: Owner or staff permission is required to open{" "}
          <code className="font-mono">/admin</code>.
        </div>
      ) : null}

      <div className="rounded-2xl border border-hairline bg-cream p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
              Verified Customer Session
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-plum">
              {profile?.full_name ? profile.full_name : "Your Account"}
            </h1>
            <p className="mt-1 font-mono text-xs text-muted">{user.email}</p>
          </div>

          <form action="/auth/sign-out" method="POST">
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center rounded-md border border-plum px-5 text-sm font-semibold text-plum transition-colors hover:bg-blush"
            >
              Sign out
            </button>
          </form>
        </div>

        <dl className="mt-6 grid gap-4 border-t border-hairline pt-6 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted">
              Email
            </dt>
            <dd className="mt-1 text-sm font-medium text-ink">{user.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted">
              Default City
            </dt>
            <dd className="mt-1 text-sm font-medium text-ink">
              {profile?.default_city ?? "Not set yet"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted">
              Role
            </dt>
            <dd className="mt-1 text-sm font-medium text-ink">
              {staff ? `Staff (${staff.role})` : "Customer"}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-hairline pt-6">
          <Link
            href="/account/orders"
            className="inline-flex h-11 items-center justify-center rounded-md bg-plum px-5 text-sm font-semibold text-ivory hover:bg-plum-hover"
          >
            My Orders
          </Link>
          <Link
            href="/shop"
            className="inline-flex h-11 items-center justify-center rounded-md border border-plum bg-ivory px-5 text-sm font-semibold text-plum hover:bg-blush"
          >
            Browse collection
          </Link>
          <Link
            href="/auth/update-password"
            className="inline-flex h-11 items-center justify-center rounded-md border border-hairline bg-ivory px-5 text-sm font-medium text-ink hover:border-plum"
          >
            Change password
          </Link>
          {staff ? (
            <Link
              href="/admin"
              className="inline-flex h-11 items-center justify-center rounded-md bg-ink px-5 text-sm font-semibold text-ivory hover:bg-plum"
            >
              Open Owner Dashboard →
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <Suspense fallback={<div className="h-56 animate-pulse rounded-2xl bg-cream" />}>
        <AccountContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireStaffPage } from "@/lib/auth";
import { computeStoreHealthSummary } from "@/lib/admin-metrics";
import { formatPkr } from "@/lib/pricing";
import { fetchStoreSettings } from "@/lib/store-settings";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Owner Dashboard",
  description: "Protected Loom & Petal staff operations console and store health.",
  robots: { index: false, follow: false },
};

async function AdminDashboardContent({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; scope?: string }>;
}) {
  const staff = await requireStaffPage();
  const [params, supabase, settings] = await Promise.all([
    searchParams,
    createServerSupabaseClient(),
    fetchStoreSettings(),
  ]);

  const fromDate = (params.from ?? "").trim();
  const toDate = (params.to ?? "").trim();
  const scope = params.scope === "real" ? "real" : "test";

  let ordersQuery = supabase
    .from("orders")
    .select(
      "id, total_pkr, payment_method, payment_status, fulfillment_status, is_test, created_at",
    );

  if (/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
    ordersQuery = ordersQuery.gte("created_at", `${fromDate}T00:00:00+05:00`);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
    ordersQuery = ordersQuery.lte("created_at", `${toDate}T23:59:59.999+05:00`);
  }

  const [
    ordersRes,
    refundsRes,
    productsRes,
    variantsRes,
    pendingOutboxRes,
  ] = await Promise.all([
    ordersQuery,
    supabase.from("refunds").select("id, order_id, amount_pkr, status, is_test"),
    supabase.from("products").select("id, status"),
    supabase.from("variants").select("id, product_id, stock"),
    supabase
      .from("notification_outbox")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
  ]);

  const allOrders = ordersRes.data ?? [];
  const allRefunds = refundsRes.data ?? [];
  const allProducts = productsRes.data ?? [];
  const allVariants = variantsRes.data ?? [];

  const publishedProductIds = new Set(
    allProducts.filter((p) => p.status === "published").map((p) => p.id),
  );
  const lowStockCount = allVariants.filter(
    (v) => publishedProductIds.has(v.product_id) && (v.stock === 1 || v.stock === 2),
  ).length;
  const soldOutCount = allVariants.filter(
    (v) => publishedProductIds.has(v.product_id) && v.stock === 0,
  ).length;

  const realMetrics = computeStoreHealthSummary(allOrders, allRefunds, false);
  const testMetrics = computeStoreHealthSummary(allOrders, allRefunds, true);
  const activeMetrics = scope === "real" ? realMetrics : testMetrics;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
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

      {settings.checkout_paused ? (
        <div
          role="alert"
          className="rounded-xl border border-alert/40 bg-alert/10 px-4 py-3 text-sm font-medium text-alert"
        >
          Emergency Checkout Pause is ACTIVE. Shoppers cannot place orders until
          re-enabled in{" "}
          <Link href="/admin/settings" className="underline font-semibold">
            Settings
          </Link>
          .
        </div>
      ) : null}

      {/* Quick Navigation Tiles */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/admin/orders"
          className="rounded-xl border border-hairline bg-cream p-4 transition-colors hover:border-plum hover:bg-blush/50"
        >
          <p className="font-mono text-xs uppercase text-muted">Fulfillment</p>
          <p className="mt-1 font-serif text-xl font-semibold text-plum">
            Order Queue →
          </p>
          <p className="mt-1 text-xs text-muted">
            {pendingOutboxRes.count ?? 0} pending email(s) in outbox
          </p>
        </Link>

        <Link
          href="/admin/products"
          className="rounded-xl border border-hairline bg-cream p-4 transition-colors hover:border-plum hover:bg-blush/50"
        >
          <p className="font-mono text-xs uppercase text-muted">Catalog</p>
          <p className="mt-1 font-serif text-xl font-semibold text-plum">
            Products &amp; Styles →
          </p>
          <p className="mt-1 text-xs text-muted">
            {publishedProductIds.size} published / {allProducts.length} total
          </p>
        </Link>

        <Link
          href="/admin/inventory"
          className="rounded-xl border border-hairline bg-cream p-4 transition-colors hover:border-plum hover:bg-blush/50"
        >
          <p className="font-mono text-xs uppercase text-muted">Stock Ledger</p>
          <p className="mt-1 font-serif text-xl font-semibold text-plum">
            Inventory &amp; CSV Check →
          </p>
          <p className="mt-1 text-xs text-muted">
            {lowStockCount} low-stock · {soldOutCount} sold-out
          </p>
        </Link>

        <Link
          href="/admin/settings"
          className="rounded-xl border border-hairline bg-cream p-4 transition-colors hover:border-plum hover:bg-blush/50"
        >
          <p className="font-mono text-xs uppercase text-muted">Rules</p>
          <p className="mt-1 font-serif text-xl font-semibold text-plum">
            Promos &amp; Settings →
          </p>
          <p className="mt-1 text-xs text-muted">
            Shipping fees, coupons (PKT), copy &amp; pause switch
          </p>
        </Link>
      </div>

      {/* Date & Real-vs-Test Scope Filters */}
      <form
        action="/admin"
        method="GET"
        className="grid gap-3 rounded-2xl border border-hairline bg-cream p-4 sm:grid-cols-4"
      >
        <div>
          <label
            htmlFor="dash-scope"
            className="block text-xs font-medium uppercase tracking-wider text-muted"
          >
            Reporting Ledger
          </label>
          <select
            id="dash-scope"
            name="scope"
            defaultValue={scope}
            className="mt-1 h-10 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink"
          >
            <option value="test">
              Demo / Test Transactions ({testMetrics.totalOrders})
            </option>
            <option value="real">
              Real Live Reporting ({realMetrics.totalOrders})
            </option>
          </select>
        </div>

        <div>
          <label
            htmlFor="dash-from"
            className="block text-xs font-medium uppercase tracking-wider text-muted"
          >
            From Date (PKT)
          </label>
          <input
            id="dash-from"
            name="from"
            type="date"
            defaultValue={fromDate}
            className="mt-1 h-10 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink"
          />
        </div>

        <div>
          <label
            htmlFor="dash-to"
            className="block text-xs font-medium uppercase tracking-wider text-muted"
          >
            To Date (PKT)
          </label>
          <input
            id="dash-to"
            name="to"
            type="date"
            defaultValue={toDate}
            className="mt-1 h-10 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink"
          />
        </div>

        <div className="flex items-end gap-2">
          <button
            type="submit"
            className="h-10 flex-1 rounded-md bg-plum px-4 text-sm font-semibold text-ivory hover:bg-plum-hover"
          >
            Apply Filter
          </button>
          <Link
            href="/admin"
            className="inline-flex h-10 items-center rounded-md border border-hairline bg-white px-3 text-xs font-medium text-ink hover:border-plum"
          >
            Reset
          </Link>
        </div>
      </form>

      {/* Clear separation banner between Real & Test ledgers */}
      <div
        data-testid="ledger-scope-banner"
        className={`rounded-xl border px-4 py-3 text-xs font-medium ${
          scope === "test"
            ? "border-plum/30 bg-blush/70 text-plum"
            : "border-available/30 bg-available/10 text-available"
        }`}
      >
        {scope === "test" ? (
          <>
            <strong>DEMO / TEST TRANSACTIONS LEDGER:</strong> Displaying test
            orders only. Real live reporting remains isolated (
            {realMetrics.totalOrders} live orders,{" "}
            {formatPkr(realMetrics.netCollectedPkr)} net collected).
          </>
        ) : (
          <>
            <strong>REAL LIVE REPORTING LEDGER:</strong> Test transactions (
            {testMetrics.totalOrders} demo orders) are strictly excluded from
            these totals.
          </>
        )}
      </div>

      {/* Store Health & Accounting Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-hairline bg-cream p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Total Placed Orders
          </p>
          <p
            data-testid="metric-placed-orders"
            className="mt-2 font-serif text-4xl font-semibold text-plum"
          >
            {activeMetrics.activePlacedOrders}
          </p>
          <p className="mt-1 text-xs text-muted">
            {activeMetrics.cancelledOrders} cancelled · {activeMetrics.totalOrders}{" "}
            total in range
          </p>
        </div>

        <div className="rounded-xl border border-hairline bg-cream p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Open COD (Uncollected)
          </p>
          <p
            data-testid="metric-open-cod"
            className="mt-2 font-serif text-3xl font-semibold text-ink"
          >
            {formatPkr(activeMetrics.openCodPkr)}
          </p>
          <p className="mt-1 text-xs text-muted">
            {activeMetrics.openCodCount} unpaid COD order(s) — adds PKR 0 to cash
            until confirmed
          </p>
        </div>

        <div className="rounded-xl border border-hairline bg-cream p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Confirmed Collections
          </p>
          <p
            data-testid="metric-confirmed-collections"
            className="mt-2 font-serif text-3xl font-semibold text-available"
          >
            {formatPkr(activeMetrics.confirmedCollectionsPkr)}
          </p>
          <p className="mt-1 text-xs text-muted">
            Verified paid online + staff-confirmed COD cash
          </p>
        </div>

        <div className="rounded-xl border border-hairline bg-cream p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Confirmed Refunds
          </p>
          <p
            data-testid="metric-confirmed-refunds"
            className="mt-2 font-serif text-3xl font-semibold text-alert"
          >
            {formatPkr(activeMetrics.confirmedRefundsPkr)}
          </p>
          <p className="mt-1 text-xs text-muted">
            {formatPkr(activeMetrics.pendingRefundsPkr)} pending reconciliation
          </p>
        </div>

        <div className="rounded-xl border-2 border-plum/40 bg-ivory p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-plum">
            Net Collected (Paid − Reconciled Refunds)
          </p>
          <p
            data-testid="metric-net-collected"
            className="mt-2 font-serif text-3xl font-bold text-plum"
          >
            {formatPkr(activeMetrics.netCollectedPkr)}
          </p>
          <p className="mt-1 text-xs text-muted">
            Excludes uncollected COD &amp; pending online payments
          </p>
        </div>

        <div className="rounded-xl border border-hairline bg-cream p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Inventory Health (Published)
          </p>
          <p
            data-testid="metric-low-stock"
            className="mt-2 font-serif text-3xl font-semibold text-ink"
          >
            {lowStockCount} low · {soldOutCount} out
          </p>
          <p className="mt-1 text-xs text-muted">
            <Link href="/admin/inventory" className="font-semibold text-plum underline">
              Inspect low-stock SKUs →
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; scope?: string }>;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-cream" />}>
        <AdminDashboardContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

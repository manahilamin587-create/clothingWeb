import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireStaffPage } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatPkr } from "@/lib/pricing";
import { AdminOutboxRunner } from "@/components/admin-outbox-runner";

export const metadata: Metadata = {
  title: "Admin Order Queue",
  description: "Staff order fulfillment, payment verification, and returns queue.",
  robots: { index: false, follow: false },
};

const STATUS_OPTIONS = [
  "all",
  "placed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
] as const;

function badgeClass(status: string): string {
  switch (status) {
    case "delivered":
    case "paid":
      return "bg-available/15 text-available border-available/30";
    case "cancelled":
    case "failed":
    case "review_required":
      return "bg-alert/10 text-alert border-alert/30";
    default:
      return "bg-blush text-plum border-plum/20";
  }
}

async function AdminOrdersContent({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    q?: string;
    from?: string;
    to?: string;
  }>;
}) {
  await requireStaffPage();
  const params = await searchParams;
  const supabase = await createServerSupabaseClient();

  const statusFilter =
    params.status && STATUS_OPTIONS.includes(params.status as (typeof STATUS_OPTIONS)[number])
      ? params.status
      : "all";
  const searchQuery = (params.q ?? "").trim();
  const fromDate = (params.from ?? "").trim();
  const toDate = (params.to ?? "").trim();

  let query = supabase
    .from("orders")
    .select(
      "id, order_number, buyer_name, buyer_email, city, total_pkr, payment_method, payment_status, fulfillment_status, courier, tracking_reference, is_test, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (statusFilter !== "all") {
    query = query.eq("fulfillment_status", statusFilter);
  }
  if (searchQuery) {
    query = query.ilike("order_number", `%${searchQuery}%`);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
    query = query.gte("created_at", `${fromDate}T00:00:00Z`);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
    query = query.lte("created_at", `${toDate}T23:59:59.999Z`);
  }

  const [
    { data: orders },
    { count: pendingOutboxCount },
    { count: openReturnsCount },
    { data: lastSweep },
  ] = await Promise.all([
    query,
    supabase
      .from("notification_outbox")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase
      .from("returns")
      .select("id", { count: "exact", head: true })
      .in("status", ["requested", "approved"]),
    supabase
      .from("worker_runs")
      .select("run_type, status, outbox_sent, holds_released, finished_at")
      .order("finished_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const orderList = orders ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
            Staff Operations · Orders &amp; Returns
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-plum">
            Order Queue
          </h1>
          <p className="mt-1 text-sm text-muted">
            {orderList.length} matching order(s) · {openReturnsCount ?? 0} open
            return request(s)
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:items-end">
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin"
              className="inline-flex h-10 items-center justify-center rounded-md border border-hairline bg-cream px-4 text-sm font-medium text-ink hover:border-plum"
            >
              ← Owner Dashboard
            </Link>
          </div>
          <AdminOutboxRunner pendingOutboxCount={pendingOutboxCount ?? 0} />
          {lastSweep ? (
            <p className="font-mono text-[11px] text-muted">
              Last sweep ({lastSweep.run_type}): {lastSweep.status.toUpperCase()} ·{" "}
              {lastSweep.outbox_sent} sent · {lastSweep.holds_released} holds released ·{" "}
              {new Date(lastSweep.finished_at).toLocaleString("en-PK", {
                timeZone: "Asia/Karachi",
                dateStyle: "short",
                timeStyle: "short",
              })}{" "}
              PKT
            </p>
          ) : null}
        </div>
      </div>

      {/* Filters */}
      <form
        action="/admin/orders"
        method="GET"
        className="grid gap-3 rounded-xl border border-hairline bg-cream p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div>
          <label
            htmlFor="filter-q"
            className="block text-xs font-medium uppercase tracking-wider text-muted"
          >
            Order Number
          </label>
          <input
            id="filter-q"
            name="q"
            type="search"
            defaultValue={searchQuery}
            placeholder="LP-2026-..."
            className="mt-1 h-10 w-full rounded-md border border-hairline bg-white px-3 font-mono text-sm text-ink"
          />
        </div>

        <div>
          <label
            htmlFor="filter-status"
            className="block text-xs font-medium uppercase tracking-wider text-muted"
          >
            Fulfillment Status
          </label>
          <select
            id="filter-status"
            name="status"
            defaultValue={statusFilter}
            className="mt-1 h-10 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt === "all" ? "All statuses" : opt.toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-from"
            className="block text-xs font-medium uppercase tracking-wider text-muted"
          >
            From Date
          </label>
          <input
            id="filter-from"
            name="from"
            type="date"
            defaultValue={fromDate}
            className="mt-1 h-10 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink"
          />
        </div>

        <div>
          <label
            htmlFor="filter-to"
            className="block text-xs font-medium uppercase tracking-wider text-muted"
          >
            To Date
          </label>
          <input
            id="filter-to"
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
            Filter
          </button>
          <Link
            href="/admin/orders"
            className="inline-flex h-10 items-center justify-center rounded-md border border-hairline bg-white px-3 text-sm font-medium text-ink hover:border-plum"
          >
            Reset
          </Link>
        </div>
      </form>

      {/* Queue List */}
      {orderList.length === 0 ? (
        <div className="rounded-2xl border border-hairline bg-cream p-8 text-center text-sm text-muted">
          No orders match your current filters.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-hairline bg-cream">
          <table className="min-w-full divide-y divide-hairline text-left text-sm">
            <thead className="bg-ivory font-mono text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Buyer</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Fulfillment</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline bg-cream">
              {orderList.map((order) => (
                <tr key={order.id} className="hover:bg-ivory/60">
                  <td className="px-4 py-3 align-top">
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="font-mono font-semibold text-plum hover:underline"
                    >
                      {order.order_number}
                    </Link>
                    <div className="mt-0.5 text-xs text-muted">
                      {new Date(order.created_at).toLocaleString("en-PK", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </div>
                  </td>
                  <td className="px-4 py-3 align-top">
                    <p className="font-medium text-ink">{order.buyer_name}</p>
                    <p className="font-mono text-xs text-muted">
                      {order.buyer_email}
                    </p>
                  </td>
                  <td className="px-4 py-3 align-top text-ink">{order.city}</td>
                  <td className="px-4 py-3 align-top">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-xs uppercase ${badgeClass(order.payment_status)}`}
                    >
                      {order.payment_method === "cod" ? "COD" : "SIM"} ·{" "}
                      {order.payment_status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 align-top">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-xs uppercase ${badgeClass(order.fulfillment_status)}`}
                    >
                      {order.fulfillment_status}
                    </span>
                    {order.tracking_reference ? (
                      <p className="mt-0.5 font-mono text-xs text-muted">
                        {order.courier} · {order.tracking_reference}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right align-top font-mono font-semibold text-ink">
                    {formatPkr(order.total_pkr)}
                  </td>
                  <td className="px-4 py-3 text-right align-top">
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="inline-flex h-9 items-center justify-center rounded-md border border-plum px-3 text-xs font-semibold text-plum hover:bg-blush"
                    >
                      Inspect →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    q?: string;
    from?: string;
    to?: string;
  }>;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-cream" />}
      >
        <AdminOrdersContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireCustomer } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  CustomerOrdersClient,
  type CustomerOrderRecord,
} from "@/components/customer-orders-client";

export const metadata: Metadata = {
  title: "My Orders",
  description: "View your Loom & Petal test orders, cancellations, and returns.",
  robots: { index: false, follow: false },
};

function isWithinReturnWindow(
  fulfillmentStatus: string,
  deliveredAt: string | null,
): boolean {
  if (fulfillmentStatus !== "delivered" || !deliveredAt) return false;
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  return Date.now() - new Date(deliveredAt).getTime() <= sevenDaysMs;
}

async function CustomerOrdersContent() {
  const user = await requireCustomer();
  const supabase = await createServerSupabaseClient();

  const { data: ordersData } = await supabase
    .from("orders")
    .select(
      "id, order_number, city, shipping_address, subtotal_pkr, discount_pkr, coupon_code, delivery_fee_pkr, total_pkr, payment_method, payment_status, fulfillment_status, courier, tracking_reference, delivered_at, created_at",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const orderRows = ordersData ?? [];
  const orderIds = orderRows.map((o) => o.id);

  let hydratedOrders: CustomerOrderRecord[] = [];
  if (orderIds.length > 0) {
    const [itemsRes, eventsRes, returnsRes, refundsRes] = await Promise.all([
      supabase
        .from("order_items")
        .select(
          "id, order_id, sku, title, color, size, unit_price_pkr, qty, line_total_pkr, image_path",
        )
        .in("order_id", orderIds),
      supabase
        .from("order_events")
        .select("id, order_id, event_type, from_state, to_state, note, created_at")
        .in("order_id", orderIds)
        .order("created_at", { ascending: true }),
      supabase
        .from("returns")
        .select(
          "id, order_id, status, reason, staff_notes, created_at, return_items(id, order_item_id, qty, condition, stock_restored)",
        )
        .in("order_id", orderIds)
        .order("created_at", { ascending: false }),
      supabase
        .from("refunds")
        .select("id, order_id, amount_pkr, status, reason, is_test, created_at")
        .in("order_id", orderIds)
        .order("created_at", { ascending: false }),
    ]);

    const itemsByOrder = new Map<string, CustomerOrderRecord["items"]>();
    for (const item of itemsRes.data ?? []) {
      const list = itemsByOrder.get(item.order_id) ?? [];
      list.push(item);
      itemsByOrder.set(item.order_id, list);
    }

    const eventsByOrder = new Map<string, CustomerOrderRecord["events"]>();
    for (const ev of eventsRes.data ?? []) {
      const list = eventsByOrder.get(ev.order_id) ?? [];
      list.push(ev);
      eventsByOrder.set(ev.order_id, list);
    }

    const returnsByOrder = new Map<string, CustomerOrderRecord["returns"]>();
    for (const ret of returnsRes.data ?? []) {
      const list = returnsByOrder.get(ret.order_id) ?? [];
      list.push({
        id: ret.id,
        status: ret.status,
        reason: ret.reason,
        staff_notes: ret.staff_notes,
        created_at: ret.created_at,
        return_items: Array.isArray(ret.return_items) ? ret.return_items : [],
      });
      returnsByOrder.set(ret.order_id, list);
    }

    const refundsByOrder = new Map<string, CustomerOrderRecord["refunds"]>();
    for (const ref of refundsRes.data ?? []) {
      const list = refundsByOrder.get(ref.order_id) ?? [];
      list.push(ref);
      refundsByOrder.set(ref.order_id, list);
    }

    hydratedOrders = orderRows.map((o) => ({
      ...o,
      payment_method: o.payment_method as "cod" | "online_sim",
      within_return_window: isWithinReturnWindow(
        o.fulfillment_status,
        o.delivered_at,
      ),
      items: itemsByOrder.get(o.id) ?? [],
      events: eventsByOrder.get(o.id) ?? [],
      returns: returnsByOrder.get(o.id) ?? [],
      refunds: refundsByOrder.get(o.id) ?? [],
    }));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
            Account · Order History
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-plum">
            My Orders
          </h1>
          <p className="mt-1 text-sm text-muted">
            Signed in as <span className="font-mono">{user.email}</span>. Only
            orders belonging to your account appear here.
          </p>
        </div>

        <Link
          href="/account"
          className="inline-flex h-10 items-center justify-center rounded-md border border-hairline bg-cream px-4 text-sm font-medium text-ink hover:border-plum"
        >
          ← Back to Account
        </Link>
      </div>

      {hydratedOrders.length === 0 ? (
        <div className="rounded-2xl border border-hairline bg-cream p-8 text-center">
          <p className="font-serif text-xl font-semibold text-ink">
            No orders yet
          </p>
          <p className="mt-2 text-sm text-muted">
            Orders placed while signed in will appear here with live status,
            tracking details, and self-service returns.
          </p>
          <Link
            href="/shop"
            className="mt-5 inline-flex h-11 items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory hover:bg-plum-hover"
          >
            Browse Ready-to-Wear
          </Link>
        </div>
      ) : (
        <CustomerOrdersClient orders={hydratedOrders} />
      )}
    </div>
  );
}

export default function AccountOrdersPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-cream" />}
      >
        <CustomerOrdersContent />
      </Suspense>
    </div>
  );
}

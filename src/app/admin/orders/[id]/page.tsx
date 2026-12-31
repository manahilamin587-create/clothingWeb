import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaffPage } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatPkr } from "@/lib/pricing";
import {
  AdminOrderActions,
  type AdminReturnRecord,
} from "@/components/admin-order-actions";

export const metadata: Metadata = {
  title: "Admin Order Detail",
  description: "Inspect and manage an individual Loom & Petal order.",
  robots: { index: false, follow: false },
};

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireStaffPage();
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  const { data: order } = await supabase
    .from("orders")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!order) {
    notFound();
  }

  const [
    itemsRes,
    eventsRes,
    attemptsRes,
    returnsRes,
    refundsRes,
    inboxRes,
  ] = await Promise.all([
    supabase.from("order_items").select("*").eq("order_id", order.id),
    supabase
      .from("order_events")
      .select("*")
      .eq("order_id", order.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("payment_attempts")
      .select("*")
      .eq("order_id", order.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("returns")
      .select("*, return_items(*)")
      .eq("order_id", order.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("refunds")
      .select("*")
      .eq("order_id", order.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("local_mail_inbox")
      .select("*")
      .eq("order_id", order.id)
      .order("delivered_at", { ascending: false }),
  ]);

  const items = itemsRes.data ?? [];
  const itemById = new Map(items.map((item) => [item.id, item]));

  const returns: AdminReturnRecord[] = (returnsRes.data ?? []).map((ret) => ({
    id: ret.id,
    status: ret.status,
    reason: ret.reason,
    staff_notes: ret.staff_notes,
    created_at: ret.created_at,
    items: (Array.isArray(ret.return_items) ? ret.return_items : []).map(
      (ri: {
        id: string;
        order_item_id: string;
        qty: number;
        condition: string;
        stock_restored: boolean;
      }) => {
        const matched = itemById.get(ri.order_item_id);
        return {
          id: ri.id,
          order_item_id: ri.order_item_id,
          title: matched?.title ?? "Order Item",
          sku: matched?.sku ?? "SKU",
          qty: ri.qty,
          condition: ri.condition,
          stock_restored: ri.stock_restored,
        };
      },
    ),
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
            Staff Order Record · {order.is_test ? "TEST ORDER" : "LIVE"}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-plum">
            {order.order_number}
          </h1>
          <p className="mt-1 text-xs text-muted">
            Created{" "}
            {new Date(order.created_at).toLocaleString("en-PK", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        </div>

        <Link
          href="/admin/orders"
          className="inline-flex h-10 items-center justify-center rounded-md border border-hairline bg-cream px-4 text-sm font-medium text-ink hover:border-plum"
        >
          ← Back to Order Queue
        </Link>
      </div>

      {/* Status & Private Buyer Snapshot */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <AdminOrderActions
            orderId={order.id}
            fulfillmentStatus={order.fulfillment_status}
            paymentMethod={order.payment_method as "cod" | "online_sim"}
            paymentStatus={order.payment_status}
            returns={returns}
            pendingRefundIds={(refundsRes.data ?? [])
              .filter((r) => r.status === "pending")
              .map((r) => ({
                id: r.id,
                amount_pkr: r.amount_pkr,
                reason: r.reason,
              }))}
          />

          {/* Immutable Line Snapshots */}
          <section className="rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
            <h2 className="font-serif text-xl font-semibold text-ink">
              Immutable Order Snapshot
            </h2>
            <p className="mt-1 text-xs text-muted">
              Captured at checkout. Subsequent catalog price or title edits do
              not alter these historical records.
            </p>
            <ul className="mt-4 divide-y divide-hairline">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium text-ink">{item.title}</p>
                    <p className="font-mono text-xs text-muted">
                      {item.sku} · {item.color} · Size {item.size} · Qty{" "}
                      {item.qty}
                    </p>
                  </div>
                  <p className="font-mono text-sm font-semibold text-ink">
                    {formatPkr(item.line_total_pkr)}{" "}
                    <span className="text-xs font-normal text-muted">
                      ({formatPkr(item.unit_price_pkr)} ea)
                    </span>
                  </p>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-1.5 border-t border-hairline pt-4 text-sm">
              <div className="flex justify-between text-muted">
                <dt>Subtotal</dt>
                <dd className="font-mono">{formatPkr(order.subtotal_pkr)}</dd>
              </div>
              {order.discount_pkr > 0 ? (
                <div className="flex justify-between text-available">
                  <dt>
                    Discount {order.coupon_code ? `(${order.coupon_code})` : ""}
                  </dt>
                  <dd className="font-mono">-{formatPkr(order.discount_pkr)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between text-muted">
                <dt>Delivery ({order.city})</dt>
                <dd className="font-mono">
                  {order.delivery_fee_pkr === 0
                    ? "FREE"
                    : formatPkr(order.delivery_fee_pkr)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-hairline pt-2 font-semibold text-ink">
                <dt>Total Due</dt>
                <dd className="font-mono">{formatPkr(order.total_pkr)}</dd>
              </div>
            </dl>
          </section>

          {/* Local Mail Capture Receipts */}
          <section className="rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
            <h2 className="font-serif text-xl font-semibold text-ink">
              Delivered Local Mail Receipts ({inboxRes.data?.length ?? 0})
            </h2>
            {(inboxRes.data ?? []).length === 0 ? (
              <p className="mt-2 text-sm text-muted">
                No local mail messages delivered for this order yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {(inboxRes.data ?? []).map((mail) => (
                  <li
                    key={mail.id}
                    className="rounded-xl border border-hairline bg-ivory p-4 text-sm"
                  >
                    <div className="flex flex-wrap justify-between gap-2">
                      <p className="font-semibold text-plum">{mail.subject}</p>
                      <span className="font-mono text-xs text-muted">
                        {new Date(mail.delivered_at).toLocaleString("en-PK", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-xs text-muted">
                      To: {mail.recipient_email}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-xs text-ink">
                      {mail.body_text}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Timestamped Audit Timeline */}
          <section className="rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
            <h2 className="font-serif text-xl font-semibold text-ink">
              Order Audit Timeline
            </h2>
            <ol className="mt-3 space-y-2 text-sm">
              {(eventsRes.data ?? []).map((ev) => (
                <li
                  key={ev.id}
                  className="flex flex-col gap-0.5 border-b border-hairline pb-2 last:border-b-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted">
                      {new Date(ev.created_at).toLocaleString("en-PK", {
                        dateStyle: "short",
                        timeStyle: "medium",
                      })}
                    </span>
                    <span className="rounded bg-blush px-1.5 py-0.5 font-mono text-xs font-semibold uppercase text-plum">
                      {ev.event_type}
                    </span>
                    <span className="font-mono text-xs text-muted">
                      actor: {ev.actor_type}
                    </span>
                  </div>
                  <p className="text-xs text-ink">{ev.note}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Right Column: Private Customer & Payment Details */}
        <aside className="space-y-6">
          <section className="rounded-2xl border border-hairline bg-cream p-5">
            <h2 className="font-serif text-lg font-semibold text-ink">
              Order State
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Fulfillment</dt>
                <dd className="font-mono font-semibold uppercase text-plum">
                  {order.fulfillment_status}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Payment Method</dt>
                <dd className="font-mono uppercase text-ink">
                  {order.payment_method}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Payment Status</dt>
                <dd className="font-mono font-semibold uppercase text-ink">
                  {order.payment_status}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Stock Restored</dt>
                <dd className="font-mono text-ink">
                  {order.stock_restored ? "YES" : "NO"}
                </dd>
              </div>
              {order.courier ? (
                <div className="flex justify-between">
                  <dt className="text-muted">Courier</dt>
                  <dd className="font-medium text-ink">{order.courier}</dd>
                </div>
              ) : null}
              {order.tracking_reference ? (
                <div className="flex justify-between">
                  <dt className="text-muted">Tracking Ref</dt>
                  <dd className="font-mono text-ink">
                    {order.tracking_reference}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="rounded-2xl border border-hairline bg-cream p-5">
            <h2 className="font-serif text-lg font-semibold text-ink">
              Private Buyer Details
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div>
                <dt className="text-xs uppercase text-muted">Full Name</dt>
                <dd className="font-medium text-ink">{order.buyer_name}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted">Email</dt>
                <dd className="font-mono text-xs text-ink">
                  {order.buyer_email}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted">Phone</dt>
                <dd className="font-mono text-xs text-ink">
                  {order.buyer_phone}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted">Shipping Address</dt>
                <dd className="text-ink">
                  {order.shipping_address}, {order.city}
                </dd>
              </div>
            </dl>
          </section>

          {(attemptsRes.data ?? []).length > 0 ? (
            <section className="rounded-2xl border border-hairline bg-cream p-5">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Payment Attempts
              </h2>
              <ul className="mt-3 space-y-2 text-xs">
                {(attemptsRes.data ?? []).map((att) => (
                  <li
                    key={att.id}
                    className="rounded-lg border border-hairline bg-ivory p-3"
                  >
                    <p className="font-mono font-semibold text-plum">
                      {att.provider_ref}
                    </p>
                    <p className="mt-0.5 text-muted">
                      {att.provider} · {formatPkr(att.amount_pkr)} ·{" "}
                      <strong className="uppercase text-ink">
                        {att.status}
                      </strong>
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {(refundsRes.data ?? []).length > 0 ? (
            <section className="rounded-2xl border border-hairline bg-cream p-5">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Refund Records
              </h2>
              <ul className="mt-3 space-y-2 text-xs">
                {(refundsRes.data ?? []).map((ref) => (
                  <li
                    key={ref.id}
                    className="rounded-lg border border-hairline bg-ivory p-3"
                  >
                    <p className="font-mono font-semibold text-ink">
                      {formatPkr(ref.amount_pkr)} ·{" "}
                      <span className="uppercase text-plum">{ref.status}</span>
                    </p>
                    <p className="mt-0.5 text-muted">{ref.reason}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

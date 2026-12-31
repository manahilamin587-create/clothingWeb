import type { Metadata } from "next";
import Link from "next/link";
import { sha256Hex } from "@/lib/checkout-security";
import { formatPkr } from "@/lib/pricing";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Order Tracking",
  description: "Private guest order status and tracking view for Loom & Petal.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

interface GuestTrackedOrder {
  orderNumber: string;
  city: string;
  currency: string;
  subtotalPkr: number;
  discountPkr: number;
  deliveryFeePkr: number;
  totalPkr: number;
  paymentMethod: "cod" | "online_sim";
  paymentStatus: string;
  fulfillmentStatus: string;
  courier: string | null;
  trackingReference: string | null;
  isTest: boolean;
  createdAt: string;
  items: {
    sku: string;
    title: string;
    color: string;
    size: string;
    qty: number;
    unitPricePkr: number;
    lineTotalPkr: number;
  }[];
  events: {
    eventType: string;
    toState: string | null;
    note: string;
    createdAt: string;
  }[];
}

export default async function GuestOrderTrackingPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ confirmed?: string }>;
}) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const digest = sha256Hex(token);

  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.rpc("lookup_guest_order_by_token", {
    p_token_digest: digest,
  });

  const order = (data ?? null) as GuestTrackedOrder | null;

  if (!order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-alert">
          Tracking Link Unavailable
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">
          This tracking link is invalid, expired, or revoked
        </h1>
        <p className="mt-3 text-sm text-muted">
          For shopper privacy, order details cannot be viewed with a public
          order number alone. If you ordered while signed in, check your account
          order history.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/account/orders"
            className="inline-flex h-11 items-center rounded-md bg-plum px-5 text-sm font-semibold text-ivory hover:bg-plum-hover"
          >
            Account Orders
          </Link>
          <Link
            href="/shop"
            className="inline-flex h-11 items-center rounded-md border border-plum px-5 text-sm font-semibold text-plum hover:bg-blush"
          >
            Shop Collection
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      {query.confirmed === "1" ? (
        <div
          role="status"
          data-testid="order-confirmed-banner"
          className="mb-6 rounded-xl border border-available/40 bg-available/10 p-4 text-sm text-available"
        >
          <p className="font-semibold">
            Thank you! Your demo order {order.orderNumber} is confirmed.
          </p>
          <p className="mt-1 text-xs text-ink">
            Bookmark this private link to follow packing and dispatch updates.
            Reloading this page safely keeps your confirmation visible.
          </p>
        </div>
      ) : null}

      <div className="rounded-2xl border border-hairline bg-cream p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
              {order.isTest ? "Demo Order · Minimal Private Tracking View" : "Order Status"}
            </p>
            <h1
              data-testid="tracked-order-number"
              className="mt-1 font-serif text-3xl font-semibold text-plum"
            >
              {order.orderNumber}
            </h1>
            <p className="mt-1 text-xs text-muted">
              Destination city: <strong className="text-ink">{order.city}</strong>{" "}
              (full address hidden for privacy)
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <span
              data-testid="tracked-fulfillment-status"
              className="rounded-full bg-plum px-3 py-1 font-mono text-xs font-semibold uppercase text-ivory"
            >
              {order.fulfillmentStatus}
            </span>
            <span
              data-testid="tracked-payment-status"
              className="rounded-full border border-hairline bg-ivory px-3 py-1 font-mono text-xs font-semibold uppercase text-ink"
            >
              {order.paymentMethod === "cod" ? "COD" : "Online Sim"} ·{" "}
              {order.paymentStatus}
            </span>
          </div>
        </div>

        {order.courier && order.trackingReference ? (
          <div className="rounded-xl border border-plum/30 bg-blush/70 p-4 text-sm">
            <p className="font-semibold text-plum">Dispatch Tracking</p>
            <p className="mt-1 text-ink">
              Courier: <strong>{order.courier}</strong> · Reference:{" "}
              <code className="font-mono font-semibold">
                {order.trackingReference}
              </code>
            </p>
          </div>
        ) : null}

        {/* Items */}
        <div>
          <h2 className="font-serif text-xl font-semibold text-ink">Items</h2>
          <ul className="mt-3 divide-y divide-hairline rounded-xl border border-hairline bg-ivory">
            {order.items.map((item, idx) => (
              <li
                key={`${item.sku}-${idx}`}
                className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-ink">{item.title}</p>
                  <p className="text-xs text-muted">
                    {item.color} · Size {item.size} · Qty {item.qty} ·{" "}
                    <span className="font-mono">{item.sku}</span>
                  </p>
                </div>
                <p className="font-semibold text-plum">
                  {formatPkr(item.lineTotalPkr)}
                </p>
              </li>
            ))}
          </ul>
        </div>

        {/* Totals */}
        <dl className="space-y-1.5 border-t border-hairline pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">Subtotal</dt>
            <dd className="font-medium text-ink">{formatPkr(order.subtotalPkr)}</dd>
          </div>
          {order.discountPkr > 0 ? (
            <div className="flex justify-between text-available">
              <dt>Discount</dt>
              <dd className="font-medium">− {formatPkr(order.discountPkr)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt className="text-muted">Delivery</dt>
            <dd className="font-medium text-ink">
              {order.deliveryFeePkr === 0 ? "Free" : formatPkr(order.deliveryFeePkr)}
            </dd>
          </div>
          <div className="flex justify-between border-t border-hairline pt-2 text-base font-bold text-ink">
            <dt>
              {order.paymentMethod === "cod" && order.paymentStatus === "unpaid"
                ? "Unpaid COD Amount Due"
                : "Total"}
            </dt>
            <dd data-testid="tracked-total" className="text-plum">
              {formatPkr(order.totalPkr)}
            </dd>
          </div>
        </dl>

        {/* Timeline */}
        <div className="border-t border-hairline pt-4">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Status Timeline
          </h2>
          <ol className="mt-3 space-y-2">
            {order.events.map((ev, idx) => (
              <li
                key={idx}
                className="flex flex-wrap items-baseline justify-between gap-2 text-xs"
              >
                <span className="font-medium text-ink">{ev.note}</span>
                <span className="font-mono text-muted">
                  {new Date(ev.createdAt).toLocaleString("en-PK", {
                    timeZone: "Asia/Karachi",
                  })}{" "}
                  PKT
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="pt-2">
          <Link
            href="/shop"
            className="text-sm font-semibold text-plum hover:underline"
          >
            ← Continue shopping
          </Link>
        </div>
      </div>
    </div>
  );
}

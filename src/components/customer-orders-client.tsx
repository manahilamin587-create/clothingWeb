"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatPkr } from "@/lib/pricing";

export interface CustomerOrderItem {
  id: string;
  sku: string;
  title: string;
  color: string;
  size: string;
  unit_price_pkr: number;
  qty: number;
  line_total_pkr: number;
  image_path: string;
}

export interface CustomerOrderEvent {
  id: string;
  event_type: string;
  from_state: string | null;
  to_state: string | null;
  note: string;
  created_at: string;
}

export interface CustomerReturnItem {
  id: string;
  order_item_id: string;
  qty: number;
  condition: string;
  stock_restored: boolean;
}

export interface CustomerReturn {
  id: string;
  status: string;
  reason: string;
  staff_notes: string;
  created_at: string;
  return_items: CustomerReturnItem[];
}

export interface CustomerRefund {
  id: string;
  amount_pkr: number;
  status: string;
  reason: string;
  is_test: boolean;
  created_at: string;
}

export interface CustomerOrderRecord {
  id: string;
  order_number: string;
  city: string;
  shipping_address: string;
  subtotal_pkr: number;
  discount_pkr: number;
  coupon_code: string | null;
  delivery_fee_pkr: number;
  total_pkr: number;
  payment_method: "cod" | "online_sim";
  payment_status: string;
  fulfillment_status: string;
  courier: string | null;
  tracking_reference: string | null;
  delivered_at: string | null;
  within_return_window: boolean;
  created_at: string;
  items: CustomerOrderItem[];
  events: CustomerOrderEvent[];
  returns: CustomerReturn[];
  refunds: CustomerRefund[];
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "delivered":
    case "paid":
    case "completed":
    case "reconciled":
      return "bg-available/15 text-available border-available/30";
    case "cancelled":
    case "failed":
    case "declined":
    case "review_required":
      return "bg-alert/10 text-alert border-alert/30";
    default:
      return "bg-blush text-plum border-plum/20";
  }
}

export function CustomerOrdersClient({
  orders,
}: {
  orders: CustomerOrderRecord[];
}) {
  const router = useRouter();
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [returnOpenOrderId, setReturnOpenOrderId] = useState<string | null>(null);
  const [returnReason, setReturnReason] = useState("");
  const [returnQtys, setReturnQtys] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState<
    Record<string, { type: "ok" | "error"; message: string }>
  >({});

  async function handleCancel(orderId: string) {
    setBusyOrderId(orderId);
    setFeedback((prev) => {
      const next = { ...prev };
      delete next[orderId];
      return next;
    });

    try {
      const res = await fetch(`/api/orders/${orderId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Cancelled by customer before dispatch" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback((prev) => ({
          ...prev,
          [orderId]: {
            type: "error",
            message: data.error ?? "Unable to cancel this order.",
          },
        }));
      } else {
        setFeedback((prev) => ({
          ...prev,
          [orderId]: {
            type: "ok",
            message: "Order cancelled and stock released.",
          },
        }));
        router.refresh();
      }
    } catch {
      setFeedback((prev) => ({
        ...prev,
        [orderId]: {
          type: "error",
          message: "Network error while cancelling order.",
        },
      }));
    } finally {
      setBusyOrderId(null);
    }
  }

  function openReturnForm(order: CustomerOrderRecord) {
    setReturnOpenOrderId(order.id);
    setReturnReason("");
    const defaults: Record<string, number> = {};
    for (const item of order.items) {
      const alreadyRequested = order.returns
        .filter((r) => r.status !== "declined")
        .flatMap((r) => r.return_items)
        .filter((ri) => ri.order_item_id === item.id)
        .reduce((sum, ri) => sum + ri.qty, 0);
      const remaining = Math.max(0, item.qty - alreadyRequested);
      defaults[item.id] = remaining > 0 ? 1 : 0;
    }
    setReturnQtys(defaults);
  }

  async function handleSubmitReturn(order: CustomerOrderRecord) {
    const selectedItems = order.items
      .map((item) => ({
        orderItemId: item.id,
        qty: returnQtys[item.id] ?? 0,
      }))
      .filter((i) => i.qty > 0);

    if (selectedItems.length === 0) {
      setFeedback((prev) => ({
        ...prev,
        [order.id]: {
          type: "error",
          message: "Select at least 1 unit to return.",
        },
      }));
      return;
    }

    if (returnReason.trim().length < 3) {
      setFeedback((prev) => ({
        ...prev,
        [order.id]: {
          type: "error",
          message: "Please provide a short reason for your return request.",
        },
      }));
      return;
    }

    setBusyOrderId(order.id);
    try {
      const res = await fetch(`/api/orders/${order.id}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: returnReason.trim(),
          items: selectedItems,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback((prev) => ({
          ...prev,
          [order.id]: {
            type: "error",
            message: data.error ?? "Unable to submit return request.",
          },
        }));
      } else {
        setReturnOpenOrderId(null);
        setReturnReason("");
        setFeedback((prev) => ({
          ...prev,
          [order.id]: {
            type: "ok",
            message: "Return request submitted for staff review.",
          },
        }));
        router.refresh();
      }
    } catch {
      setFeedback((prev) => ({
        ...prev,
        [order.id]: {
          type: "error",
          message: "Network error while submitting return request.",
        },
      }));
    } finally {
      setBusyOrderId(null);
    }
  }

  return (
    <div className="space-y-6">
      {orders.map((order) => {
        const canCancel =
          order.fulfillment_status === "placed" ||
          order.fulfillment_status === "packed";

        const withinReturnWindow = order.within_return_window;

        const remainingByItemId: Record<string, number> = {};
        let totalRemainingReturnable = 0;
        for (const item of order.items) {
          const requestedQty = order.returns
            .filter((r) => r.status !== "declined")
            .flatMap((r) => r.return_items)
            .filter((ri) => ri.order_item_id === item.id)
            .reduce((sum, ri) => sum + ri.qty, 0);
          const rem = Math.max(0, item.qty - requestedQty);
          remainingByItemId[item.id] = rem;
          totalRemainingReturnable += rem;
        }

        const canReturn = withinReturnWindow && totalRemainingReturnable > 0;
        const note = feedback[order.id];

        return (
          <article
            key={order.id}
            className="rounded-2xl border border-hairline bg-cream p-5 sm:p-6"
          >
            <div className="flex flex-col gap-3 border-b border-hairline pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-mono text-base font-semibold text-plum">
                    {order.order_number}
                  </h2>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium uppercase ${statusBadgeClass(order.fulfillment_status)}`}
                  >
                    {order.fulfillment_status}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium uppercase ${statusBadgeClass(order.payment_status)}`}
                  >
                    {order.payment_method === "cod" ? "COD" : "Online Sim"} ·{" "}
                    {order.payment_status.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Placed on{" "}
                  {new Date(order.created_at).toLocaleString("en-PK", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}{" "}
                  · Delivery to {order.city}
                </p>
              </div>

              <div className="text-left sm:text-right">
                <p className="font-mono text-lg font-bold text-ink">
                  {formatPkr(order.total_pkr)}
                </p>
                {order.courier && order.tracking_reference ? (
                  <p className="font-mono text-xs text-plum">
                    {order.courier}: {order.tracking_reference}
                  </p>
                ) : null}
              </div>
            </div>

            {note ? (
              <div
                role={note.type === "error" ? "alert" : "status"}
                className={`mt-4 rounded-lg border px-4 py-2.5 text-sm ${
                  note.type === "error"
                    ? "border-alert/30 bg-alert/10 text-alert"
                    : "border-available/30 bg-available/10 text-available"
                }`}
              >
                {note.message}
              </div>
            ) : null}

            {/* Immutable item snapshots */}
            <ul className="mt-4 divide-y divide-hairline">
              {order.items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium text-ink">{item.title}</p>
                    <p className="text-xs text-muted">
                      {item.color} · Size {item.size} · SKU{" "}
                      <span className="font-mono">{item.sku}</span> · Qty{" "}
                      {item.qty}
                    </p>
                  </div>
                  <p className="font-mono text-sm font-medium text-ink">
                    {formatPkr(item.line_total_pkr)}{" "}
                    <span className="text-xs text-muted">
                      ({formatPkr(item.unit_price_pkr)} ea)
                    </span>
                  </p>
                </li>
              ))}
            </ul>

            {/* Totals breakdown */}
            <dl className="mt-3 grid gap-1 border-t border-hairline pt-3 text-sm sm:ml-auto sm:max-w-xs">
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
              <div className="flex justify-between border-t border-hairline pt-1.5 font-semibold text-ink">
                <dt>Total</dt>
                <dd className="font-mono">{formatPkr(order.total_pkr)}</dd>
              </div>
            </dl>

            {/* Returns & refunds status */}
            {order.returns.length > 0 ? (
              <div className="mt-4 rounded-xl border border-hairline bg-ivory p-4">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-muted">
                  Return Requests
                </h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {order.returns.map((ret) => (
                    <li
                      key={ret.id}
                      className="flex flex-col gap-1 border-b border-hairline pb-2 last:border-b-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-xs uppercase ${statusBadgeClass(ret.status)}`}
                        >
                          {ret.status}
                        </span>
                        <span className="text-ink">{ret.reason}</span>
                      </div>
                      {ret.staff_notes ? (
                        <p className="text-xs text-muted">
                          Staff note: {ret.staff_notes}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {order.refunds.length > 0 ? (
              <div className="mt-3 rounded-xl border border-hairline bg-ivory p-4">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-muted">
                  Test Refunds
                </h3>
                <ul className="mt-2 space-y-1 text-sm">
                  {order.refunds.map((ref) => (
                    <li
                      key={ref.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="text-ink">
                        {formatPkr(ref.amount_pkr)} · {ref.reason}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-xs uppercase ${statusBadgeClass(ref.status)}`}
                      >
                        {ref.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* Order Actions */}
            <div className="mt-4 flex flex-wrap gap-3 border-t border-hairline pt-4">
              {canCancel ? (
                <button
                  type="button"
                  disabled={busyOrderId === order.id}
                  onClick={() => handleCancel(order.id)}
                  className="inline-flex h-10 items-center justify-center rounded-md border border-alert/40 bg-ivory px-4 text-sm font-medium text-alert transition-colors hover:bg-alert/10 disabled:opacity-50"
                >
                  {busyOrderId === order.id ? "Cancelling..." : "Cancel order"}
                </button>
              ) : null}

              {canReturn && returnOpenOrderId !== order.id ? (
                <button
                  type="button"
                  onClick={() => openReturnForm(order)}
                  className="inline-flex h-10 items-center justify-center rounded-md bg-plum px-4 text-sm font-semibold text-ivory transition-colors hover:bg-plum-hover"
                >
                  Request return
                </button>
              ) : null}
            </div>

            {/* Inline return request drawer */}
            {returnOpenOrderId === order.id ? (
              <div className="mt-4 rounded-xl border border-plum/30 bg-ivory p-4">
                <h3 className="font-serif text-lg font-semibold text-plum">
                  Request a Return (7-Day Window)
                </h3>
                <p className="mt-1 text-xs text-muted">
                  Choose the quantity to return for each eligible item. Staff
                  will inspect returned items before restoring resellable stock.
                </p>

                <div className="mt-3 space-y-2">
                  {order.items.map((item) => {
                    const maxQty = remainingByItemId[item.id] ?? 0;
                    if (maxQty === 0) return null;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-cream px-3 py-2 text-sm"
                      >
                        <div>
                          <p className="font-medium text-ink">{item.title}</p>
                          <p className="text-xs text-muted">
                            {item.color} · {item.size} (max {maxQty})
                          </p>
                        </div>
                        <label className="flex items-center gap-2 text-xs text-muted">
                          <span>Qty</span>
                          <input
                            type="number"
                            min={0}
                            max={maxQty}
                            value={returnQtys[item.id] ?? 0}
                            onChange={(e) => {
                              const parsed = Math.max(
                                0,
                                Math.min(maxQty, Number(e.target.value) || 0),
                              );
                              setReturnQtys((prev) => ({
                                ...prev,
                                [item.id]: parsed,
                              }));
                            }}
                            className="h-9 w-16 rounded-md border border-hairline bg-white px-2 text-center font-mono text-sm text-ink"
                          />
                        </label>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3">
                  <label
                    htmlFor={`return-reason-${order.id}`}
                    className="block text-xs font-medium uppercase tracking-wider text-muted"
                  >
                    Reason for return
                  </label>
                  <textarea
                    id={`return-reason-${order.id}`}
                    rows={2}
                    maxLength={500}
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    placeholder="e.g., Size M runs slightly large, requesting exchange or refund"
                    className="mt-1 w-full rounded-md border border-hairline bg-white px-3 py-2 text-sm text-ink"
                  />
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyOrderId === order.id}
                    onClick={() => handleSubmitReturn(order)}
                    className="inline-flex h-10 items-center justify-center rounded-md bg-plum px-4 text-sm font-semibold text-ivory hover:bg-plum-hover disabled:opacity-50"
                  >
                    {busyOrderId === order.id
                      ? "Submitting..."
                      : "Submit return request"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReturnOpenOrderId(null)}
                    className="inline-flex h-10 items-center justify-center rounded-md border border-hairline bg-white px-4 text-sm font-medium text-ink hover:border-plum"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}

            {/* Order timeline */}
            {order.events.length > 0 ? (
              <details className="mt-4 border-t border-hairline pt-3">
                <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-muted hover:text-plum">
                  Order activity timeline ({order.events.length})
                </summary>
                <ol className="mt-2 space-y-1.5 text-xs text-muted">
                  {order.events.map((ev) => (
                    <li key={ev.id} className="flex flex-wrap gap-x-2">
                      <span className="font-mono text-ink">
                        {new Date(ev.created_at).toLocaleString("en-PK", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </span>
                      <span className="font-mono uppercase text-plum">
                        {ev.event_type}
                      </span>
                      <span>{ev.note}</span>
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}

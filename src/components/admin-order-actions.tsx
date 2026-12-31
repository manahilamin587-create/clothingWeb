"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export interface AdminReturnItemInput {
  id: string;
  order_item_id: string;
  title: string;
  sku: string;
  qty: number;
  condition: string;
  stock_restored: boolean;
}

export interface AdminReturnRecord {
  id: string;
  status: string;
  reason: string;
  staff_notes: string;
  created_at: string;
  items: AdminReturnItemInput[];
}

export function AdminOrderActions({
  orderId,
  fulfillmentStatus,
  paymentMethod,
  paymentStatus,
  returns,
  pendingRefundIds = [],
}: {
  orderId: string;
  fulfillmentStatus: string;
  paymentMethod: "cod" | "online_sim";
  paymentStatus: string;
  returns: AdminReturnRecord[];
  pendingRefundIds?: { id: string; amount_pkr: number; reason: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [courier, setCourier] = useState("TCS Express");
  const [trackingReference, setTrackingReference] = useState("");
  const [cancelReason, setCancelReason] = useState("Cancelled by staff");
  const [manualRefundAmt, setManualRefundAmt] = useState("");
  const [manualRefundReason, setManualRefundReason] = useState("Partial test refund");
  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    message: string;
  } | null>(null);

  const [itemConditions, setItemConditions] = useState<
    Record<string, "resellable" | "damaged">
  >(() => {
    const initial: Record<string, "resellable" | "damaged"> = {};
    for (const ret of returns) {
      for (const ri of ret.items) {
        initial[ri.id] =
          ri.condition === "damaged" ? "damaged" : "resellable";
      }
    }
    return initial;
  });
  const [staffNotes, setStaffNotes] = useState<Record<string, string>>({});
  const [refundAmounts, setRefundAmounts] = useState<Record<string, string>>({});

  async function runOrderAction(body: Record<string, unknown>, okMessage: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Order action failed.",
        });
      } else {
        setFeedback({ type: "ok", message: okMessage });
        router.refresh();
      }
    } catch {
      setFeedback({ type: "error", message: "Network error performing action." });
    } finally {
      setBusy(false);
    }
  }

  async function runReturnAction(
    ret: AdminReturnRecord,
    action: "approve" | "decline" | "receive_and_complete",
  ) {
    setBusy(true);
    setFeedback(null);
    try {
      const refundRaw = (refundAmounts[ret.id] ?? "").trim();
      const refundAmountPkr =
        refundRaw.length > 0 && /^\d+$/.test(refundRaw)
          ? Number.parseInt(refundRaw, 10)
          : null;

      const res = await fetch(`/api/admin/returns/${ret.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          staffNotes: staffNotes[ret.id] ?? "",
          refundAmountPkr,
          itemConditions:
            action === "receive_and_complete"
              ? ret.items.map((item) => ({
                  returnItemId: item.id,
                  condition: itemConditions[item.id] ?? "resellable",
                }))
              : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Return processing failed.",
        });
      } else {
        setFeedback({
          type: "ok",
          message: `Return updated (${action.replaceAll("_", " ")}).`,
        });
        router.refresh();
      }
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while processing return.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "error"
              ? "border-alert/40 bg-alert/10 text-alert"
              : "border-available/40 bg-available/10 text-available"
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      {/* Fulfillment & Payment Controls */}
      <section className="rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Fulfillment &amp; Payment Actions
        </h2>

        {paymentMethod === "online_sim" &&
        paymentStatus !== "paid" &&
        (fulfillmentStatus === "placed" || fulfillmentStatus === "packed") ? (
          <div
            role="status"
            data-testid="unpaid-online-fulfillment-guard"
            className="mt-3 rounded-lg border border-alert/30 bg-alert/10 px-3.5 py-2.5 text-xs font-medium text-alert"
          >
            Packing and shipping are disabled because this online test order is{" "}
            <strong className="uppercase">{paymentStatus.replace("_", " ")}</strong>.
            Wait for verified payment confirmation or cancel the order. Cash on
            Delivery orders remain eligible to pack and ship before collection.
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-3">
          {fulfillmentStatus === "placed" ? (
            <button
              type="button"
              disabled={
                busy ||
                (paymentMethod === "online_sim" && paymentStatus !== "paid")
              }
              onClick={() =>
                runOrderAction({ action: "pack" }, "Order marked as packed.")
              }
              className="inline-flex h-10 items-center justify-center rounded-md bg-plum px-4 text-sm font-semibold text-ivory hover:bg-plum-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              Mark Packed
            </button>
          ) : null}

          {fulfillmentStatus === "shipped" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runOrderAction(
                  { action: "deliver" },
                  "Order marked as delivered.",
                )
              }
              className="inline-flex h-10 items-center justify-center rounded-md bg-available px-4 text-sm font-semibold text-ivory hover:opacity-90 disabled:opacity-50"
            >
              Mark Delivered
            </button>
          ) : null}

          {paymentMethod === "cod" &&
          paymentStatus !== "paid" &&
          fulfillmentStatus !== "cancelled" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runOrderAction(
                  { action: "confirm_cod" },
                  "COD cash collection confirmed as paid.",
                )
              }
              className="inline-flex h-10 items-center justify-center rounded-md border border-available bg-ivory px-4 text-sm font-semibold text-available hover:bg-available/10 disabled:opacity-50"
            >
              Confirm COD Payment Collected
            </button>
          ) : null}
        </div>

        {/* Ship Form (packed -> shipped) */}
        {fulfillmentStatus === "packed" ? (
          <div className="mt-5 rounded-xl border border-hairline bg-ivory p-4">
            <h3 className="text-sm font-semibold text-ink">
              Dispatch Shipment
            </h3>
            {paymentMethod === "online_sim" && paymentStatus !== "paid" ? (
              <p className="mt-1 text-xs text-alert">
                Unpaid simulated online orders cannot be shipped until payment
                is verified.
              </p>
            ) : null}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="ship-courier"
                  className="block text-xs font-medium uppercase tracking-wider text-muted"
                >
                  Courier
                </label>
                <input
                  id="ship-courier"
                  type="text"
                  value={courier}
                  onChange={(e) => setCourier(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink"
                />
              </div>
              <div>
                <label
                  htmlFor="ship-tracking"
                  className="block text-xs font-medium uppercase tracking-wider text-muted"
                >
                  Tracking Reference
                </label>
                <input
                  id="ship-tracking"
                  type="text"
                  value={trackingReference}
                  onChange={(e) => setTrackingReference(e.target.value)}
                  placeholder="e.g., TCS-LHR-90412"
                  className="mt-1 h-10 w-full rounded-md border border-hairline bg-white px-3 font-mono text-sm text-ink"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={
                busy ||
                (paymentMethod === "online_sim" && paymentStatus !== "paid")
              }
              onClick={() =>
                runOrderAction(
                  {
                    action: "ship",
                    courier: courier.trim(),
                    trackingReference: trackingReference.trim(),
                  },
                  "Order shipped and dispatch notification queued.",
                )
              }
              className="mt-3 inline-flex h-10 items-center justify-center rounded-md bg-plum px-5 text-sm font-semibold text-ivory hover:bg-plum-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              Ship Order &amp; Notify Buyer
            </button>
          </div>
        ) : null}

        {/* Cancel Form (placed or packed only) */}
        {fulfillmentStatus === "placed" || fulfillmentStatus === "packed" ? (
          <div className="mt-5 rounded-xl border border-alert/30 bg-ivory p-4">
            <h3 className="text-sm font-semibold text-alert">
              Cancel Order Before Dispatch
            </h3>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                aria-label="Cancellation reason"
                className="h-10 flex-1 rounded-md border border-hairline bg-white px-3 text-sm text-ink"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runOrderAction(
                    { action: "cancel", reason: cancelReason.trim() },
                    "Order cancelled and stock restored once.",
                  )
                }
                className="inline-flex h-10 items-center justify-center rounded-md bg-alert px-4 text-sm font-semibold text-ivory hover:opacity-90 disabled:opacity-50"
              >
                Cancel Order
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {/* Manual Refund & Reconciliation Controls (for paid orders) */}
      {paymentStatus === "paid" || paymentStatus === "refund_pending" ? (
        <section className="rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Test Refunds &amp; Reconciliation
          </h2>
          <p className="mt-1 text-xs text-muted">
            Reconciled refunds reduce Net Collected on the Owner Dashboard.
          </p>

          {pendingRefundIds.length > 0 ? (
            <div className="mt-3 space-y-2">
              {pendingRefundIds.map((pr) => (
                <div
                  key={pr.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hairline bg-ivory px-3 py-2 text-xs"
                >
                  <span>
                    Pending refund: <strong>PKR {pr.amount_pkr}</strong> ·{" "}
                    {pr.reason}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setFeedback(null);
                      try {
                        const res = await fetch("/api/admin/refunds", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "reconcile",
                            refundId: pr.id,
                          }),
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          setFeedback({
                            type: "error",
                            message: data.error ?? "Failed to reconcile refund.",
                          });
                        } else {
                          setFeedback({
                            type: "ok",
                            message: "Refund reconciled.",
                          });
                          router.refresh();
                        }
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="h-8 rounded bg-plum px-3 text-xs font-semibold text-ivory hover:bg-plum-hover disabled:opacity-50"
                  >
                    Mark Reconciled
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <input
              type="number"
              min={1}
              aria-label="Refund amount PKR"
              value={manualRefundAmt}
              onChange={(e) => setManualRefundAmt(e.target.value)}
              placeholder="Amount PKR (e.g. 1000)"
              className="h-10 rounded-md border border-hairline bg-white px-3 font-mono text-sm"
            />
            <input
              type="text"
              aria-label="Refund reason"
              value={manualRefundReason}
              onChange={(e) => setManualRefundReason(e.target.value)}
              placeholder="Refund reason..."
              className="h-10 rounded-md border border-hairline bg-white px-3 text-sm"
            />
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const amountPkr = Number.parseInt(manualRefundAmt, 10);
                if (!Number.isInteger(amountPkr) || amountPkr <= 0) {
                  setFeedback({
                    type: "error",
                    message: "Enter a positive integer PKR refund amount.",
                  });
                  return;
                }
                setBusy(true);
                setFeedback(null);
                try {
                  const res = await fetch("/api/admin/refunds", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "record",
                      orderId,
                      amountPkr,
                      reason: manualRefundReason.trim(),
                      reconcile: true,
                    }),
                  });
                  const data = await res.json().catch(() => ({}));
                  if (!res.ok) {
                    setFeedback({
                      type: "error",
                      message: data.error ?? "Failed to record refund.",
                    });
                  } else {
                    setManualRefundAmt("");
                    setFeedback({
                      type: "ok",
                      message: `Recorded & reconciled test refund of PKR ${amountPkr}.`,
                    });
                    router.refresh();
                  }
                } finally {
                  setBusy(false);
                }
              }}
              className="h-10 rounded-md bg-plum px-4 text-xs font-semibold text-ivory hover:bg-plum-hover disabled:opacity-50"
            >
              Record &amp; Reconcile Refund
            </button>
          </div>
        </section>
      ) : null}

      {/* Return Inspections */}
      {returns.length > 0 ? (
        <section className="rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Return Requests &amp; Stock Inspection
          </h2>
          <div className="mt-4 space-y-4">
            {returns.map((ret) => {
              const isActionable =
                ret.status === "requested" || ret.status === "approved";

              return (
                <div
                  key={ret.id}
                  className="rounded-xl border border-hairline bg-ivory p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold uppercase text-plum">
                      Status: {ret.status}
                    </span>
                    <span className="text-xs text-muted">
                      {new Date(ret.created_at).toLocaleString("en-PK", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-ink">
                    <strong>Buyer reason:</strong> {ret.reason}
                  </p>

                  <div className="mt-3 space-y-2">
                    {ret.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col gap-2 rounded-lg border border-hairline bg-cream px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="font-medium text-ink">
                            {item.title} × {item.qty}
                          </p>
                          <p className="font-mono text-xs text-muted">
                            {item.sku} · Condition: {item.condition} · Stock
                            restored: {item.stock_restored ? "YES" : "NO"}
                          </p>
                        </div>

                        {isActionable ? (
                          <select
                            aria-label={`Inspection condition for ${item.sku}`}
                            value={itemConditions[item.id] ?? "resellable"}
                            onChange={(e) =>
                              setItemConditions((prev) => ({
                                ...prev,
                                [item.id]: e.target.value as
                                  | "resellable"
                                  | "damaged",
                              }))
                            }
                            className="h-9 rounded-md border border-hairline bg-white px-2.5 text-xs font-medium text-ink"
                          >
                            <option value="resellable">
                              Resellable (restore stock)
                            </option>
                            <option value="damaged">
                              Damaged (keep off sale)
                            </option>
                          </select>
                        ) : null}
                      </div>
                    ))}
                  </div>

                  {isActionable ? (
                    <div className="mt-3 space-y-3 border-t border-hairline pt-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium uppercase tracking-wider text-muted">
                            Staff Notes
                          </label>
                          <input
                            type="text"
                            value={staffNotes[ret.id] ?? ""}
                            onChange={(e) =>
                              setStaffNotes((prev) => ({
                                ...prev,
                                [ret.id]: e.target.value,
                              }))
                            }
                            placeholder="Inspection notes..."
                            className="mt-1 h-9 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium uppercase tracking-wider text-muted">
                            Optional Test Refund (PKR)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={refundAmounts[ret.id] ?? ""}
                            onChange={(e) =>
                              setRefundAmounts((prev) => ({
                                ...prev,
                                [ret.id]: e.target.value,
                              }))
                            }
                            placeholder="e.g., 3200"
                            className="mt-1 h-9 w-full rounded-md border border-hairline bg-white px-3 font-mono text-sm text-ink"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {ret.status === "requested" ? (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => runReturnAction(ret, "approve")}
                              className="inline-flex h-9 items-center justify-center rounded-md border border-plum bg-white px-3 text-xs font-semibold text-plum hover:bg-blush disabled:opacity-50"
                            >
                              Approve Return
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => runReturnAction(ret, "decline")}
                              className="inline-flex h-9 items-center justify-center rounded-md border border-alert/40 bg-white px-3 text-xs font-semibold text-alert hover:bg-alert/10 disabled:opacity-50"
                            >
                              Decline Return
                            </button>
                          </>
                        ) : null}

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runReturnAction(ret, "receive_and_complete")
                          }
                          className="inline-flex h-9 items-center justify-center rounded-md bg-plum px-4 text-xs font-semibold text-ivory hover:bg-plum-hover disabled:opacity-50"
                        >
                          Receive &amp; Complete Inspection
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}

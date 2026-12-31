"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPkr } from "@/lib/pricing";

interface PaymentSimulatorClientProps {
  providerRef: string;
  orderNumber: string;
  amountPkr: number;
  trackingToken?: string;
}

export function PaymentSimulatorClient({
  providerRef,
  orderNumber,
  amountPkr,
  trackingToken,
}: PaymentSimulatorClientProps) {
  const [status, setStatus] = useState<string>("pending");
  const [message, setMessage] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const trackingHref = trackingToken
    ? `/track/${trackingToken}`
    : "/account/orders";

  const triggerOutcome = async (
    outcome: "succeeded" | "declined" | "cancelled" | "timed_out",
  ) => {
    setLoading(true);
    setMessage("");
    try {
      const res = await fetch("/api/payments/simulator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerRef,
          outcome,
          amountPkr,
          currency: "PKR",
        }),
      });
      const data = (await res.json()) as {
        processedStatus?: string;
        error?: string;
      };
      if (!res.ok) {
        setMessage(data.error ?? "Unable to process simulated event.");
        return;
      }

      setStatus(data.processedStatus ?? outcome);
      if (outcome === "succeeded") {
        setMessage(
          "Verified simulated payment event accepted. Order is now marked PAID (stock was already deducted once at placement).",
        );
      } else {
        setMessage(
          `Simulated payment ${outcome}. Your reserved stock has been released — you can return to shop or place a Cash on Delivery order instead.`,
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:py-14">
      <div className="rounded-2xl border-2 border-plum/40 bg-cream p-6 sm:p-8 space-y-6">
        <div className="rounded-lg bg-plum px-3.5 py-2 text-center font-mono text-xs font-semibold uppercase tracking-wider text-ivory">
          Simulated Test Payment Gateway · No Real Money or Card Data
        </div>

        <div>
          <p className="font-mono text-xs text-muted">Reference: {providerRef}</p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
            Order {orderNumber}
          </h1>
          <p className="mt-1 text-xl font-bold text-plum">
            {formatPkr(amountPkr)}
          </p>
          <p className="mt-2 text-xs text-muted">
            Visiting this screen alone leaves the order <strong>unpaid</strong>.
            Choose a test outcome below to send a server-signed payment event
            through the verified webhook pipeline.
          </p>
        </div>

        {message ? (
          <div
            role="status"
            data-testid="sim-result"
            className={`rounded-xl border p-4 text-sm font-medium ${
              status === "paid" || status === "already_paid"
                ? "border-available/40 bg-available/10 text-available"
                : "border-alert/40 bg-alert/10 text-alert"
            }`}
          >
            {message}
          </div>
        ) : null}

        {status === "pending" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={loading}
              data-testid="sim-approve-btn"
              onClick={() => void triggerOutcome("succeeded")}
              className="h-12 rounded-md bg-available px-4 text-sm font-semibold text-ivory hover:opacity-90 disabled:opacity-50"
            >
              Simulate Success (Paid)
            </button>
            <button
              type="button"
              disabled={loading}
              data-testid="sim-decline-btn"
              onClick={() => void triggerOutcome("declined")}
              className="h-12 rounded-md bg-alert px-4 text-sm font-semibold text-ivory hover:opacity-90 disabled:opacity-50"
            >
              Simulate Decline
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void triggerOutcome("cancelled")}
              className="h-11 rounded-md border border-hairline bg-ivory px-4 text-sm font-medium text-ink hover:border-plum disabled:opacity-50"
            >
              Simulate Cancel
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void triggerOutcome("timed_out")}
              className="h-11 rounded-md border border-hairline bg-ivory px-4 text-sm font-medium text-ink hover:border-plum disabled:opacity-50"
            >
              Simulate Timeout
            </button>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-3 border-t border-hairline pt-4">
          <Link
            href={trackingHref}
            className="inline-flex h-11 items-center justify-center rounded-md bg-plum px-5 text-sm font-semibold text-ivory hover:bg-plum-hover"
          >
            View Order Status →
          </Link>
          <Link
            href="/shop"
            className="inline-flex h-11 items-center justify-center rounded-md border border-plum px-5 text-sm font-semibold text-plum hover:bg-blush"
          >
            Return to Shop
          </Link>
        </div>
      </div>
    </div>
  );
}

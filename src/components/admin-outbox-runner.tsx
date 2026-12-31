"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function AdminOutboxRunner({
  pendingOutboxCount,
}: {
  pendingOutboxCount: number;
}) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function runWorkers() {
    setRunning(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/admin/outbox/run", {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data.error ?? "Worker sweep failed.");
      } else {
        const sent = data.outbox?.sent ?? 0;
        const failed = data.outbox?.failed ?? 0;
        const released = data.releasedExpiredHolds?.released_count ?? 0;
        setStatusMessage(
          `Sweep complete: ${sent} email(s) delivered to local inbox, ${failed} failed/retried, ${released} expired payment hold(s) released.`,
        );
        router.refresh();
      }
    } catch {
      setErrorMessage("Network error while running outbox worker.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 sm:items-end">
      <button
        type="button"
        disabled={running}
        onClick={runWorkers}
        className="inline-flex h-10 items-center justify-center rounded-md border border-plum bg-ivory px-4 text-sm font-semibold text-plum transition-colors hover:bg-blush disabled:opacity-50"
      >
        {running
          ? "Running workers..."
          : `Run Outbox & Holds Sweep (${pendingOutboxCount} pending)`}
      </button>
      {statusMessage ? (
        <p role="status" className="text-xs text-available">
          {statusMessage}
        </p>
      ) : null}
      {errorMessage ? (
        <p role="alert" className="text-xs text-alert">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}

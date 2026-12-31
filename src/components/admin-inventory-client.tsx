"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatPkr } from "@/lib/pricing";
import type { InventoryImportPreviewResult } from "@/lib/inventory-import";

export interface InventorySkuRow {
  variantId: string;
  sku: string;
  productName: string;
  productStatus: string;
  color: string;
  size: string;
  pricePkr: number;
  stock: number;
}

export interface StockMoveRow {
  id: string;
  sku: string;
  quantityDelta: number;
  reason: string;
  actorId: string | null;
  createdAt: string;
}

function createManualActionKey(sku: string): string {
  return `manual:${sku}:${Date.now()}`;
}

export function AdminInventoryClient({
  rows,
  recentMoves,
}: {
  rows: InventorySkuRow[];
  recentMoves: StockMoveRow[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"low" | "soldout" | "all">("low");
  const [query, setQuery] = useState("");
  const [deltas, setDeltas] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busySku, setBusySku] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    message: string;
  } | null>(null);

  // Preview-only CSV import check state
  const [csvText, setCsvText] = useState(
    "sku,stock,price_pkr\nLP01-IND-M,5,3200\nLP01-IND-M,3,3200\nBAD SKU,-2,abc",
  );
  const [previewResult, setPreviewResult] =
    useState<InventoryImportPreviewResult | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);

  const publishedLowStock = rows.filter(
    (r) => r.productStatus === "published" && (r.stock === 1 || r.stock === 2),
  );
  const publishedSoldOut = rows.filter(
    (r) => r.productStatus === "published" && r.stock === 0,
  );

  const baseList =
    tab === "low"
      ? publishedLowStock
      : tab === "soldout"
        ? publishedSoldOut
        : rows;

  const trimmedQ = query.trim().toLowerCase();
  const visibleRows = trimmedQ
    ? baseList.filter(
        (r) =>
          r.sku.toLowerCase().includes(trimmedQ) ||
          r.productName.toLowerCase().includes(trimmedQ) ||
          r.color.toLowerCase().includes(trimmedQ),
      )
    : baseList;

  async function handleAdjustStock(sku: string) {
    const delta = Number.parseInt(deltas[sku] ?? "0", 10);
    const reason = (reasons[sku] ?? "").trim();

    if (!Number.isInteger(delta) || delta === 0) {
      setFeedback({
        type: "error",
        message: "Enter a non-zero integer delta (e.g., +2 or -1).",
      });
      return;
    }
    if (reason.length < 3) {
      setFeedback({
        type: "error",
        message: "A stock adjustment reason is required (min 3 characters).",
      });
      return;
    }

    setBusySku(sku);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku,
          delta,
          reason,
          actionKey: createManualActionKey(sku),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Stock adjustment failed.",
        });
      } else {
        setFeedback({
          type: "ok",
          message: `Updated ${sku} by ${delta > 0 ? `+${delta}` : delta} → new stock ${data.stock}.`,
        });
        setDeltas((prev) => ({ ...prev, [sku]: "" }));
        setReasons((prev) => ({ ...prev, [sku]: "" }));
        router.refresh();
      }
    } catch {
      setFeedback({ type: "error", message: "Network error adjusting stock." });
    } finally {
      setBusySku(null);
    }
  }

  async function runPreviewImport() {
    setPreviewBusy(true);
    setPreviewResult(null);
    try {
      const res = await fetch("/api/admin/inventory/preview-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        setPreviewResult(data as InventoryImportPreviewResult);
      } else {
        setFeedback({
          type: "error",
          message: data?.error ?? "Preview check failed.",
        });
      }
    } finally {
      setPreviewBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* KPI summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-hairline bg-cream p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Published Low-Stock (1–2 units)
          </p>
          <p
            data-testid="low-stock-count"
            className="mt-2 font-serif text-4xl font-semibold text-plum"
          >
            {publishedLowStock.length}
          </p>
        </div>
        <div className="rounded-xl border border-hairline bg-cream p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Published Sold-Out (0 units)
          </p>
          <p
            data-testid="sold-out-count"
            className="mt-2 font-serif text-4xl font-semibold text-alert"
          >
            {publishedSoldOut.length}
          </p>
        </div>
        <div className="rounded-xl border border-hairline bg-cream p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            Total Tracked SKUs
          </p>
          <p className="mt-2 font-serif text-4xl font-semibold text-ink">
            {rows.length}
          </p>
        </div>
      </div>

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

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("low")}
            className={`h-10 rounded-md px-4 text-xs font-semibold ${
              tab === "low"
                ? "bg-plum text-ivory"
                : "border border-hairline bg-cream text-ink hover:border-plum"
            }`}
          >
            Low Stock ({publishedLowStock.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("soldout")}
            className={`h-10 rounded-md px-4 text-xs font-semibold ${
              tab === "soldout"
                ? "bg-alert text-ivory"
                : "border border-hairline bg-cream text-ink hover:border-plum"
            }`}
          >
            Sold Out ({publishedSoldOut.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("all")}
            className={`h-10 rounded-md px-4 text-xs font-semibold ${
              tab === "all"
                ? "bg-ink text-ivory"
                : "border border-hairline bg-cream text-ink hover:border-plum"
            }`}
          >
            All SKUs ({rows.length})
          </button>
        </div>

        <input
          type="search"
          aria-label="Filter SKUs"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search SKU or style..."
          className="h-10 w-full rounded-md border border-hairline bg-white px-3 text-sm sm:w-64"
        />
      </div>

      {/* SKU Table */}
      <div className="overflow-x-auto rounded-2xl border border-hairline bg-cream">
        <table className="min-w-full divide-y divide-hairline text-left text-sm">
          <thead className="bg-ivory font-mono text-xs uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Style</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Manual Adjustment (Requires Reason)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {visibleRows.map((row) => (
              <tr key={row.variantId} className="hover:bg-ivory/60">
                <td className="px-4 py-3 font-mono text-xs font-semibold text-plum">
                  {row.sku}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-ink">{row.productName}</p>
                  <p className="text-xs text-muted">
                    {row.color} · Size {row.size} · {row.productStatus}
                  </p>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-ink">
                  {formatPkr(row.pricePkr)}
                </td>
                <td className="px-4 py-3 font-mono font-bold text-ink">
                  <span
                    className={
                      row.stock === 0
                        ? "text-alert"
                        : row.stock <= 2
                          ? "text-plum"
                          : "text-available"
                    }
                  >
                    {row.stock}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      aria-label={`Delta for ${row.sku}`}
                      placeholder="+/-"
                      value={deltas[row.sku] ?? ""}
                      onChange={(e) =>
                        setDeltas((prev) => ({
                          ...prev,
                          [row.sku]: e.target.value,
                        }))
                      }
                      className="h-9 w-20 rounded border border-hairline bg-white px-2 font-mono text-xs"
                    />
                    <input
                      type="text"
                      aria-label={`Reason for ${row.sku}`}
                      placeholder="Adjustment reason..."
                      value={reasons[row.sku] ?? ""}
                      onChange={(e) =>
                        setReasons((prev) => ({
                          ...prev,
                          [row.sku]: e.target.value,
                        }))
                      }
                      className="h-9 min-w-[160px] flex-1 rounded border border-hairline bg-white px-2.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busySku === row.sku}
                      onClick={() => handleAdjustStock(row.sku)}
                      className="h-9 rounded-md bg-plum px-3 text-xs font-semibold text-ivory hover:bg-plum-hover disabled:opacity-50"
                    >
                      Apply
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Preview-Only CSV Import Checker */}
      <section className="rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Preview-Only CSV Import Check
        </h2>
        <p className="mt-1 text-xs text-muted">
          Validates headers, duplicate SKUs, negative stock, and invalid prices
          without writing anything to the database.
        </p>

        <textarea
          rows={5}
          aria-label="CSV preview text"
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          className="mt-3 w-full rounded-lg border border-hairline bg-white p-3 font-mono text-xs text-ink"
        />

        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            disabled={previewBusy}
            onClick={runPreviewImport}
            className="inline-flex h-10 items-center rounded-md bg-plum px-4 text-xs font-semibold text-ivory hover:bg-plum-hover disabled:opacity-50"
          >
            {previewBusy ? "Checking..." : "Run Preview Check (Read-Only)"}
          </button>
          <span className="text-xs text-muted">
            Zero database rows are modified during preview.
          </span>
        </div>

        {previewResult ? (
          <div
            data-testid="import-preview-report"
            className="mt-4 rounded-xl border border-hairline bg-ivory p-4 text-xs"
          >
            <p className="font-semibold text-ink">
              Checked {previewResult.totalRows} data row(s):{" "}
              <span className="text-available">
                {previewResult.validCount} valid
              </span>{" "}
              ·{" "}
              <span className="text-alert">
                {previewResult.errorCount} invalid
              </span>{" "}
              · Wrote to DB: <strong>NO</strong>
            </p>

            {previewResult.issues.length > 0 ? (
              <ul className="mt-2 space-y-1 text-alert">
                {previewResult.issues.map((issue, idx) => (
                  <li key={idx}>
                    Row {issue.rowNumber} ({issue.sku || "missing SKU"}):{" "}
                    {issue.message}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Recent Stock Moves Ledger */}
      <section className="rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Recent Stock Movements
        </h2>
        {recentMoves.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            No stock adjustments recorded yet.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-hairline text-xs">
            {recentMoves.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <div>
                  <span className="font-mono font-semibold text-plum">
                    {m.sku}
                  </span>{" "}
                  <span
                    className={`font-mono font-bold ${
                      m.quantityDelta > 0 ? "text-available" : "text-alert"
                    }`}
                  >
                    {m.quantityDelta > 0
                      ? `+${m.quantityDelta}`
                      : m.quantityDelta}
                  </span>{" "}
                  · <span className="text-ink">{m.reason}</span>
                </div>
                <span className="font-mono text-muted">
                  {new Date(m.createdAt).toLocaleString("en-PK", {
                    timeZone: "Asia/Karachi",
                    dateStyle: "short",
                    timeStyle: "short",
                  })}{" "}
                  PKT
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

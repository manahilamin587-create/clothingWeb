"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  formatPktDateTime,
  pktInputToUtcIso,
  utcIsoToPktInput,
} from "@/lib/request-guard";
import type { StoreSettings } from "@/lib/store-settings";

export interface AdminShippingRule {
  city: string;
  fee_pkr: number;
  free_threshold_pkr: number;
  estimated_days: string;
  enabled: boolean;
}

export interface AdminCoupon {
  code: string;
  percentage: number;
  starts_at: string;
  ends_at: string | null;
  enabled: boolean;
}

export interface AdminAuditEntry {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  created_at: string;
}

function getPastIsoMinute(): string {
  return new Date(Date.now() - 60_000).toISOString();
}

export function AdminSettingsClient({
  shippingRules,
  coupons,
  storeSettings,
  auditLogs,
}: {
  shippingRules: AdminShippingRule[];
  coupons: AdminCoupon[];
  storeSettings: StoreSettings;
  auditLogs: AdminAuditEntry[];
}) {
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    message: string;
  } | null>(null);

  const [rulesState, setRulesState] = useState(shippingRules);
  const [couponsState, setCouponsState] = useState(
    coupons.map((c) => ({
      ...c,
      startsPkt: utcIsoToPktInput(c.starts_at),
      endsPkt: utcIsoToPktInput(c.ends_at),
    })),
  );
  const [copyState, setCopyState] = useState(storeSettings);

  async function savePatch(
    key: string,
    payload: Record<string, unknown>,
    okMsg: string,
  ) {
    setBusyKey(key);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Could not save settings.",
        });
      } else {
        setFeedback({ type: "ok", message: okMsg });
        router.refresh();
      }
    } catch {
      setFeedback({ type: "error", message: "Network error saving settings." });
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-8">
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

      {/* Coupons (PKT display -> UTC storage) */}
      <section className="rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Promotions &amp; Promo Codes
        </h2>
        <p className="mt-1 text-xs text-muted">
          Dates are displayed and edited in{" "}
          <strong>Pakistan Standard Time (PKT, UTC+5)</strong> and stored in UTC.
          Rules are re-checked live at order creation.
        </p>

        <div className="mt-4 space-y-4">
          {couponsState.map((c, idx) => (
            <div
              key={c.code}
              className="rounded-xl border border-hairline bg-ivory p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-base font-bold text-plum">
                    {c.code}
                  </span>
                  <span className="ml-2 text-xs text-muted">
                    Ends: {formatPktDateTime(c.ends_at)}
                  </span>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={c.enabled}
                    onChange={(e) => {
                      const next = [...couponsState];
                      next[idx] = { ...c, enabled: e.target.checked };
                      setCouponsState(next);
                    }}
                    className="h-4 w-4 accent-plum"
                  />
                  Enabled
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs uppercase text-muted">
                    Discount %
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={c.percentage}
                    onChange={(e) => {
                      const next = [...couponsState];
                      next[idx] = {
                        ...c,
                        percentage: Number.parseInt(e.target.value, 10) || 1,
                      };
                      setCouponsState(next);
                    }}
                    className="mt-1 h-9 w-full rounded border border-hairline bg-white px-2.5 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase text-muted">
                    Starts At (PKT)
                  </label>
                  <input
                    type="datetime-local"
                    value={c.startsPkt}
                    onChange={(e) => {
                      const next = [...couponsState];
                      next[idx] = { ...c, startsPkt: e.target.value };
                      setCouponsState(next);
                    }}
                    className="mt-1 h-9 w-full rounded border border-hairline bg-white px-2.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase text-muted">
                    Ends At (PKT, optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={c.endsPkt}
                    onChange={(e) => {
                      const next = [...couponsState];
                      next[idx] = { ...c, endsPkt: e.target.value };
                      setCouponsState(next);
                    }}
                    className="mt-1 h-9 w-full rounded border border-hairline bg-white px-2.5 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyKey === `coupon:${c.code}`}
                  onClick={() => {
                    const startsAtUtc =
                      pktInputToUtcIso(c.startsPkt) ?? c.starts_at;
                    const endsAtUtc = c.endsPkt
                      ? pktInputToUtcIso(c.endsPkt)
                      : null;
                    void savePatch(
                      `coupon:${c.code}`,
                      {
                        kind: "coupon",
                        code: c.code,
                        percentage: c.percentage,
                        startsAtUtc,
                        endsAtUtc,
                        enabled: c.enabled,
                      },
                      `Saved promo code ${c.code} (stored in UTC).`,
                    );
                  }}
                  className="inline-flex h-9 items-center rounded-md bg-plum px-4 text-xs font-semibold text-ivory hover:bg-plum-hover disabled:opacity-50"
                >
                  Save {c.code}
                </button>
                <button
                  type="button"
                  disabled={busyKey === `coupon:${c.code}`}
                  onClick={() =>
                    savePatch(
                      `coupon:${c.code}`,
                      {
                        kind: "coupon",
                        code: c.code,
                        percentage: c.percentage,
                        startsAtUtc: c.starts_at,
                        endsAtUtc: getPastIsoMinute(),
                        enabled: c.enabled,
                      },
                      `Expired ${c.code} immediately. Existing orders remain untouched.`,
                    )
                  }
                  className="inline-flex h-9 items-center rounded-md border border-alert/40 bg-white px-3 text-xs font-semibold text-alert hover:bg-alert/10 disabled:opacity-50"
                >
                  Expire Now
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Shipping Rules */}
      <section className="rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Delivery Cities &amp; Fees
        </h2>
        <div className="mt-4 space-y-3">
          {rulesState.map((rule, idx) => (
            <div
              key={rule.city}
              className="grid items-end gap-3 rounded-xl border border-hairline bg-ivory p-4 sm:grid-cols-5"
            >
              <div>
                <p className="font-serif text-lg font-semibold text-plum">
                  {rule.city}
                </p>
                <label className="mt-1 inline-flex items-center gap-1.5 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={(e) => {
                      const next = [...rulesState];
                      next[idx] = { ...rule, enabled: e.target.checked };
                      setRulesState(next);
                    }}
                    className="h-4 w-4 accent-plum"
                  />
                  Supported
                </label>
              </div>
              <div>
                <label className="block text-xs uppercase text-muted">
                  Fee (PKR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={rule.fee_pkr}
                  onChange={(e) => {
                    const next = [...rulesState];
                    next[idx] = {
                      ...rule,
                      fee_pkr: Number.parseInt(e.target.value, 10) || 0,
                    };
                    setRulesState(next);
                  }}
                  className="mt-1 h-9 w-full rounded border border-hairline bg-white px-2.5 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs uppercase text-muted">
                  Free At (PKR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={rule.free_threshold_pkr}
                  onChange={(e) => {
                    const next = [...rulesState];
                    next[idx] = {
                      ...rule,
                      free_threshold_pkr:
                        Number.parseInt(e.target.value, 10) || 0,
                    };
                    setRulesState(next);
                  }}
                  className="mt-1 h-9 w-full rounded border border-hairline bg-white px-2.5 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs uppercase text-muted">
                  Estimate
                </label>
                <input
                  type="text"
                  value={rule.estimated_days}
                  onChange={(e) => {
                    const next = [...rulesState];
                    next[idx] = { ...rule, estimated_days: e.target.value };
                    setRulesState(next);
                  }}
                  className="mt-1 h-9 w-full rounded border border-hairline bg-white px-2.5 text-xs"
                />
              </div>
              <div>
                <button
                  type="button"
                  disabled={busyKey === `ship:${rule.city}`}
                  onClick={() =>
                    savePatch(
                      `ship:${rule.city}`,
                      {
                        kind: "shipping_rule",
                        city: rule.city,
                        feePkr: rule.fee_pkr,
                        freeThresholdPkr: rule.free_threshold_pkr,
                        estimatedDays: rule.estimated_days,
                        enabled: rule.enabled,
                      },
                      `Saved delivery rule for ${rule.city}.`,
                    )
                  }
                  className="h-9 w-full rounded-md bg-plum px-3 text-xs font-semibold text-ivory hover:bg-plum-hover disabled:opacity-50"
                >
                  Save {rule.city}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Storefront Home Copy & Incident Checkout Pause */}
      <section className="rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Home Page Copy &amp; Emergency Checkout Switch
        </h2>
        <div className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs uppercase text-muted">
                Hero Title
              </label>
              <input
                type="text"
                value={copyState.hero_title}
                onChange={(e) =>
                  setCopyState({ ...copyState, hero_title: e.target.value })
                }
                className="mt-1 h-10 w-full rounded border border-hairline bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase text-muted">
                Hero Subtitle
              </label>
              <input
                type="text"
                value={copyState.hero_subtitle}
                onChange={(e) =>
                  setCopyState({ ...copyState, hero_subtitle: e.target.value })
                }
                className="mt-1 h-10 w-full rounded border border-hairline bg-white px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase text-muted">
              Hero Body Copy
            </label>
            <textarea
              rows={2}
              value={copyState.hero_body}
              onChange={(e) =>
                setCopyState({ ...copyState, hero_body: e.target.value })
              }
              className="mt-1 w-full rounded border border-hairline bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="rounded-xl border border-alert/30 bg-ivory p-4 space-y-2">
            <label className="inline-flex items-center gap-2 text-sm font-semibold text-alert">
              <input
                type="checkbox"
                checked={copyState.checkout_paused}
                onChange={(e) =>
                  setCopyState({
                    ...copyState,
                    checkout_paused: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-alert"
              />
              Pause Checkout (Incident Maintenance Mode)
            </label>
            <input
              type="text"
              value={copyState.checkout_pause_reason}
              onChange={(e) =>
                setCopyState({
                  ...copyState,
                  checkout_pause_reason: e.target.value,
                })
              }
              placeholder="Optional shopper notice while checkout is paused..."
              className="h-9 w-full rounded border border-hairline bg-white px-3 text-xs"
            />
          </div>

          <button
            type="button"
            disabled={busyKey === "store_copy"}
            onClick={() =>
              savePatch(
                "store_copy",
                {
                  kind: "store_copy",
                  announcementBar: copyState.announcement_bar,
                  heroKicker: copyState.hero_kicker,
                  heroTitle: copyState.hero_title,
                  heroSubtitle: copyState.hero_subtitle,
                  heroBody: copyState.hero_body,
                  checkoutPaused: copyState.checkout_paused,
                  checkoutPauseReason: copyState.checkout_pause_reason,
                },
                "Saved storefront copy & checkout availability settings.",
              )
            }
            className="inline-flex h-10 items-center rounded-md bg-plum px-5 text-sm font-semibold text-ivory hover:bg-plum-hover disabled:opacity-50"
          >
            Save Storefront Settings
          </button>
        </div>
      </section>

      {/* Audit Log */}
      <section className="rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Recent Operational Audit Log
        </h2>
        {auditLogs.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No edits logged yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-hairline text-xs">
            {auditLogs.map((log) => (
              <li
                key={log.id}
                className="flex flex-wrap justify-between gap-2 py-2"
              >
                <span>
                  <strong className="font-mono uppercase text-plum">
                    {log.action}
                  </strong>{" "}
                  on {log.entity_type} ({log.entity_id})
                </span>
                <span className="font-mono text-muted">
                  {formatPktDateTime(log.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

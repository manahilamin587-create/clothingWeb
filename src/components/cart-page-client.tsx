"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { SafeProductImage } from "@/components/safe-product-image";
import { useStore } from "@/components/store-provider";
import { formatPkr, SUPPORTED_DEMO_CITIES } from "@/lib/pricing";

export function CartPageClient() {
  const router = useRouter();
  const {
    items,
    bagCount,
    quote,
    quoteLoading,
    quoteError,
    city,
    couponCode,
    lastRemoved,
    isSignedIn,
    setCity,
    setCouponCode,
    refreshQuote,
    setItemQty,
    removeItem,
    undoRemove,
    acceptPriceChanges,
  } = useStore();

  const [promoInput, setPromoInput] = useState(couponCode);
  const [prevCouponCode, setPrevCouponCode] = useState(couponCode);
  const [checkoutPausedMsg, setCheckoutPausedMsg] = useState("");
  const [recheckingForCheckout, setRecheckingForCheckout] = useState(false);

  if (couponCode !== prevCouponCode) {
    setPrevCouponCode(couponCode);
    setPromoInput(couponCode);
  }

  // Recheck live prices & stock whenever /cart opens (Task 2.12)
  useEffect(() => {
    void refreshQuote();
  }, [refreshQuote]);

  const handleApplyPromo = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCouponCode(promoInput.trim());
  };

  const handleProceedToCheckout = async () => {
    setCheckoutPausedMsg("");
    setRecheckingForCheckout(true);
    try {
      const fresh = await refreshQuote();
      if (!fresh) {
        setCheckoutPausedMsg(
          "Could not verify live stock right now. Please try again.",
        );
        return;
      }
      if (fresh.hasBlockingConflicts) {
        setCheckoutPausedMsg(
          "Checkout paused: stock or pricing changed for one or more items. Please review the highlighted items below.",
        );
        return;
      }
      router.push("/checkout");
    } finally {
      setRecheckingForCheckout(false);
    }
  };

  const hasPriceConflict = (quote?.conflicts ?? []).some(
    (c) => c.type === "price_changed",
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
            Shopping Bag
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-plum sm:text-4xl">
            Your Bag ({bagCount})
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void refreshQuote()}
          disabled={quoteLoading}
          className="text-xs font-semibold text-plum underline underline-offset-4 hover:text-plum-hover disabled:opacity-50"
        >
          {quoteLoading ? "Rechecking stock..." : "Recheck stock & prices"}
        </button>
      </div>

      {/* Undo banner */}
      {lastRemoved ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-plum/30 bg-blush px-4 py-3 text-sm text-ink"
        >
          <span>Removed {lastRemoved.label} from your bag.</span>
          <button
            type="button"
            onClick={() => void undoRemove()}
            className="inline-flex h-9 items-center rounded-md bg-plum px-3.5 text-xs font-semibold text-ivory hover:bg-plum-hover"
          >
            Undo remove
          </button>
        </div>
      ) : null}

      {/* Stale basket / conflict alert */}
      {quote?.hasBlockingConflicts || checkoutPausedMsg ? (
        <div
          role="alert"
          data-testid="stale-basket-alert"
          className="rounded-xl border border-alert/40 bg-alert/10 p-4 text-sm text-alert"
        >
          <p className="font-semibold">
            {checkoutPausedMsg ||
              "Some items in your bag changed availability or price."}
          </p>
          <p className="mt-1 text-xs text-ink">
            Review the highlighted lines below — the rest of your bag remains
            intact.
          </p>
          {hasPriceConflict ? (
            <button
              type="button"
              onClick={() => void acceptPriceChanges()}
              className="mt-3 inline-flex h-9 items-center rounded-md bg-plum px-3.5 text-xs font-semibold text-ivory hover:bg-plum-hover"
            >
              Review &amp; accept updated prices
            </button>
          ) : null}
        </div>
      ) : null}

      {quoteError ? (
        <div
          role="alert"
          className="rounded-xl border border-alert/40 bg-alert/10 p-4 text-sm text-alert"
        >
          {quoteError}
        </div>
      ) : null}

      {items.length === 0 ? (
        <section
          aria-labelledby="empty-bag-heading"
          className="rounded-2xl border border-hairline bg-cream px-6 py-14 text-center"
        >
          <h2
            id="empty-bag-heading"
            className="font-serif text-2xl font-semibold text-ink sm:text-3xl"
          >
            Your shopping bag is empty
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Explore our ready-to-wear kurtas, sets, shirts, and trousers with
            live per-size stock.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex h-11 items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory hover:bg-plum-hover"
          >
            Continue shopping →
          </Link>
        </section>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left 8 columns: Line items */}
          <div className="lg:col-span-8 space-y-4">
            {(quote?.lines ?? []).map((line) => {
              const hasIssue = line.status !== "ok";
              return (
                <article
                  key={line.variantId}
                  data-testid={`cart-line-${line.sku}`}
                  className={`flex flex-col gap-4 rounded-xl border p-4 sm:flex-row ${
                    hasIssue
                      ? "border-alert bg-alert/5"
                      : "border-hairline bg-cream"
                  }`}
                >
                  {line.productSlug ? (
                    <Link
                      href={`/products/${line.productSlug}?color=${encodeURIComponent(line.color)}&size=${encodeURIComponent(line.size)}`}
                      className="block h-32 w-24 shrink-0 overflow-hidden rounded-lg bg-blush/40"
                    >
                      <SafeProductImage
                        src={line.imagePath}
                        alt={line.imageAlt}
                        width={120}
                        height={150}
                        className="h-full w-full object-cover"
                      />
                    </Link>
                  ) : (
                    <div className="h-32 w-24 shrink-0 overflow-hidden rounded-lg bg-blush/40">
                      <SafeProductImage
                        src={line.imagePath}
                        alt={line.imageAlt}
                        width={120}
                        height={150}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}

                  <div className="flex flex-1 flex-col justify-between gap-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="font-serif text-xl font-semibold text-ink">
                          {line.productSlug ? (
                            <Link
                              href={`/products/${line.productSlug}?color=${encodeURIComponent(line.color)}&size=${encodeURIComponent(line.size)}`}
                              className="hover:text-plum hover:underline"
                            >
                              {line.productName}
                            </Link>
                          ) : (
                            line.productName
                          )}
                        </h2>
                        <p className="mt-0.5 text-sm text-muted">
                          Color: <strong className="text-ink">{line.color}</strong>{" "}
                          · Size: <strong className="text-ink">{line.size}</strong>
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-muted">
                          SKU: {line.sku} · Unit: {formatPkr(line.unitPricePkr)}
                        </p>
                      </div>

                      <p
                        data-testid={`line-total-${line.sku}`}
                        className="text-base font-bold text-plum"
                      >
                        {formatPkr(line.lineTotalPkr)}
                      </p>
                    </div>

                    {line.conflictMessage ? (
                      <div className="rounded-md bg-alert/10 px-3 py-2 text-xs font-medium text-alert">
                        <p>{line.conflictMessage}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {line.status === "insufficient_stock" &&
                          line.availableStock > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                void setItemQty(
                                  line.variantId,
                                  line.availableStock,
                                  `${line.productName} (${line.color} ${line.size})`,
                                )
                              }
                              className="rounded bg-plum px-2.5 py-1 text-xs font-semibold text-ivory hover:bg-plum-hover"
                            >
                              Adjust to {line.availableStock} available
                            </button>
                          ) : null}
                          {line.status === "sold_out" ||
                          line.status === "unavailable" ? (
                            <button
                              type="button"
                              onClick={() =>
                                void removeItem(
                                  line.variantId,
                                  `${line.productName} (${line.color} ${line.size})`,
                                )
                              }
                              className="rounded bg-alert px-2.5 py-1 text-xs font-semibold text-ivory"
                            >
                              Remove unavailable item
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="inline-flex h-10 items-center rounded-md border border-hairline bg-white">
                        <button
                          type="button"
                          aria-label={`Decrease quantity for ${line.productName}`}
                          onClick={() =>
                            void setItemQty(
                              line.variantId,
                              line.requestedQty - 1,
                              `${line.productName} (${line.color} ${line.size})`,
                            )
                          }
                          className="h-10 w-10 text-base font-semibold text-ink hover:bg-cream"
                        >
                          −
                        </button>
                        <span
                          data-testid={`line-qty-${line.sku}`}
                          className="min-w-9 text-center font-mono text-sm font-semibold text-ink"
                        >
                          {line.requestedQty}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity for ${line.productName}`}
                          disabled={line.requestedQty >= line.availableStock}
                          onClick={() =>
                            void setItemQty(
                              line.variantId,
                              line.requestedQty + 1,
                              `${line.productName} (${line.color} ${line.size})`,
                            )
                          }
                          className="h-10 w-10 text-base font-semibold text-ink hover:bg-cream disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          void removeItem(
                            line.variantId,
                            `${line.productName} (${line.color} ${line.size})`,
                          )
                        }
                        className="text-xs font-semibold text-alert hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}

            <div className="pt-2">
              <Link
                href="/shop"
                className="text-sm font-semibold text-plum hover:underline"
              >
                ← Continue shopping
              </Link>
            </div>
          </div>

          {/* Right 4 columns: Server-quoted summary */}
          <aside className="lg:col-span-4">
            <div className="lg:sticky lg:top-24 space-y-5 rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
              <h2 className="font-serif text-2xl font-semibold text-ink">
                Order Summary
              </h2>

              {/* City delivery estimator */}
              <div>
                <label
                  htmlFor="cart-city-select"
                  className="block text-xs font-semibold uppercase tracking-wider text-muted"
                >
                  Delivery City
                </label>
                <select
                  id="cart-city-select"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink"
                >
                  {SUPPORTED_DEMO_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {quote?.shipping.estimatedDays ? (
                  <p className="mt-1 text-xs text-muted">
                    Est. delivery to {quote.shipping.city}:{" "}
                    {quote.shipping.estimatedDays}
                  </p>
                ) : null}
              </div>

              {/* Promo code */}
              <form onSubmit={handleApplyPromo} className="space-y-1.5">
                <label
                  htmlFor="cart-promo-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-muted"
                >
                  Promo Code
                </label>
                <div className="flex gap-2">
                  <input
                    id="cart-promo-input"
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="WELCOME10"
                    maxLength={32}
                    className="h-11 min-w-0 flex-1 rounded-md border border-hairline bg-white px-3 font-mono text-sm uppercase text-ink placeholder:text-muted"
                  />
                  <button
                    type="submit"
                    className="h-11 shrink-0 rounded-md border border-plum bg-ivory px-4 text-sm font-semibold text-plum hover:bg-blush"
                  >
                    Apply
                  </button>
                </div>
                {quote?.coupon.status === "applied" ? (
                  <div className="flex items-center justify-between text-xs text-available">
                    <span>
                      Code <strong>{quote.coupon.appliedCode}</strong> applied (
                      {quote.coupon.percentage}% off)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPromoInput("");
                        setCouponCode("");
                      }}
                      className="underline"
                    >
                      Remove
                    </button>
                  </div>
                ) : quote?.coupon.reason ? (
                  <p role="alert" className="text-xs font-medium text-alert">
                    {quote.coupon.reason}
                  </p>
                ) : null}
              </form>

              {/* Server Totals */}
              {quote ? (
                <dl className="space-y-2 border-t border-hairline pt-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted">Subtotal</dt>
                    <dd
                      data-testid="quote-subtotal"
                      className="font-medium text-ink"
                    >
                      {formatPkr(quote.subtotalPkr)}
                    </dd>
                  </div>

                  {quote.discountPkr > 0 ? (
                    <div className="flex justify-between text-available">
                      <dt>Discount ({quote.coupon.appliedCode})</dt>
                      <dd data-testid="quote-discount" className="font-medium">
                        − {formatPkr(quote.discountPkr)}
                      </dd>
                    </div>
                  ) : null}

                  <div className="flex justify-between">
                    <dt className="text-muted">
                      Delivery ({quote.shipping.city})
                    </dt>
                    <dd
                      data-testid="quote-delivery"
                      className="font-medium text-ink"
                    >
                      {quote.deliveryFeePkr === 0
                        ? "Free"
                        : formatPkr(quote.deliveryFeePkr)}
                    </dd>
                  </div>

                  <div className="flex justify-between border-t border-hairline pt-3 text-base font-bold text-ink">
                    <dt>Total</dt>
                    <dd data-testid="quote-total" className="text-plum">
                      {formatPkr(quote.totalPkr)}
                    </dd>
                  </div>
                </dl>
              ) : null}

              {quote && quote.freeShippingThresholdPkr > 0 ? (
                <div className="space-y-2 rounded-lg bg-blush/55 px-3.5 py-2.5 text-xs text-ink">
                  <p>
                    {quote.amountToFreeShippingPkr > 0 ? (
                      <>
                        Add{" "}
                        <strong className="text-plum">
                          {formatPkr(quote.amountToFreeShippingPkr)}
                        </strong>{" "}
                        more for complimentary domestic delivery.
                      </>
                    ) : (
                      <span className="font-medium text-available">
                        ✓ This order qualifies for complimentary domestic
                        delivery.
                      </span>
                    )}
                  </p>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-ivory">
                    <div
                      className="h-full bg-plum transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (quote.discountedSubtotalPkr /
                              quote.freeShippingThresholdPkr) *
                              100,
                          ),
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ) : null}

              <button
                type="button"
                disabled={
                  recheckingForCheckout ||
                  quoteLoading ||
                  Boolean(quote?.hasBlockingConflicts)
                }
                onClick={() => void handleProceedToCheckout()}
                data-testid="proceed-checkout-btn"
                className="inline-flex h-12 w-full items-center justify-center rounded-md bg-plum px-5 text-sm font-semibold text-ivory transition-colors hover:bg-plum-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {recheckingForCheckout
                  ? "Verifying stock..."
                  : quote?.hasBlockingConflicts
                    ? "Resolve bag changes first"
                    : isSignedIn
                      ? "Proceed to Checkout →"
                      : "Continue as Guest →"}
              </button>

              {!isSignedIn ? (
                <p className="text-center text-xs text-muted">
                  Guest checkout requires no account.{" "}
                  <Link
                    href="/auth/sign-in?next=/cart"
                    className="font-semibold text-plum underline"
                  >
                    Sign in
                  </Link>{" "}
                  to sync your bag across devices.
                </p>
              ) : null}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

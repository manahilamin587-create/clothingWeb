"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { SafeProductImage } from "@/components/safe-product-image";
import { useStore } from "@/components/store-provider";
import { formatPkr } from "@/lib/pricing";

export function MiniBagDrawer() {
  const {
    items,
    bagCount,
    quote,
    quoteLoading,
    miniBagOpen,
    lastRemoved,
    closeMiniBag,
    setItemQty,
    removeItem,
    undoRemove,
  } = useStore();

  const drawerRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!miniBagOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMiniBag();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [miniBagOpen, closeMiniBag]);

  if (!miniBagOpen) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="animate-fade-in fixed inset-0 bg-ink/50 backdrop-blur-[2px]"
        aria-hidden="true"
        onClick={closeMiniBag}
      />
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping bag"
        className="animate-slide-in-right fixed inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-hairline bg-ivory shadow-2xl"
      >
        <div className="flex h-14 items-center justify-between border-b border-hairline px-4">
          <h2 className="font-serif text-xl font-semibold text-plum">
            Your Bag ({bagCount})
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={closeMiniBag}
            aria-label="Close shopping bag"
            className="inline-flex h-11 w-11 items-center justify-center rounded-md text-ink hover:bg-cream"
          >
            ✕
          </button>
        </div>

        {lastRemoved ? (
          <div className="flex items-center justify-between gap-2 border-b border-hairline bg-blush px-4 py-2.5 text-xs text-ink">
            <span>Removed {lastRemoved.label}.</span>
            <button
              type="button"
              onClick={() => void undoRemove()}
              className="font-semibold text-plum underline"
            >
              Undo
            </button>
          </div>
        ) : null}

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {items.length === 0 ? (
            <div className="py-14 text-center">
              <p className="font-serif text-2xl font-semibold text-ink">
                Your bag is empty
              </p>
              <p className="mt-2 text-sm text-muted">
                Select a color and size on any style to add it here.
              </p>
              <Link
                href="/shop"
                onClick={closeMiniBag}
                className="mt-6 inline-flex h-11 items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory hover:bg-plum-hover"
              >
                Browse collection
              </Link>
            </div>
          ) : quoteLoading && !quote ? (
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.variantId}
                  className="h-24 animate-pulse rounded-lg bg-cream"
                />
              ))}
            </div>
          ) : (
            <ul className="space-y-3">
              {(quote?.lines ?? []).map((line) => {
                const variantHref = line.productSlug
                  ? `/products/${line.productSlug}?color=${encodeURIComponent(line.color)}&size=${encodeURIComponent(line.size)}`
                  : "/shop";
                return (
                <li
                  key={line.variantId}
                  className={`flex gap-3 rounded-xl border p-3 ${
                    line.status !== "ok"
                      ? "border-alert bg-alert/5"
                      : "border-hairline bg-cream"
                  }`}
                >
                  <Link
                    href={variantHref}
                    onClick={closeMiniBag}
                    className="h-24 w-20 shrink-0 overflow-hidden rounded-md bg-blush/40 block"
                  >
                    <SafeProductImage
                      src={line.imagePath}
                      alt={line.imageAlt}
                      width={80}
                      height={100}
                      className="h-full w-full object-cover"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={variantHref}
                      onClick={closeMiniBag}
                      className="block truncate font-serif text-base font-semibold text-ink hover:text-plum"
                    >
                      {line.productName}
                    </Link>
                    <p className="text-xs text-muted">
                      {line.color} · Size {line.size} ·{" "}
                      <span className="font-mono">{line.sku}</span>
                    </p>
                    <p className="mt-1 text-sm font-bold text-plum">
                      {formatPkr(line.lineTotalPkr)}
                    </p>

                    {line.conflictMessage ? (
                      <p className="mt-1 text-xs font-medium text-alert">
                        {line.conflictMessage}
                      </p>
                    ) : null}

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded border border-hairline bg-white">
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
                          className="h-8 w-8 text-sm font-semibold text-ink hover:bg-cream"
                        >
                          −
                        </button>
                        <span className="min-w-7 text-center font-mono text-xs font-semibold">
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
                          className="h-8 w-8 text-sm font-semibold text-ink hover:bg-cream disabled:opacity-40"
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
                        className="text-xs font-medium text-alert hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && quote ? (
          <div className="border-t border-hairline bg-cream p-4 space-y-3">
            {/* Free shipping progress indicator */}
            {quote.freeShippingThresholdPkr > 0 ? (
              <div className="space-y-1.5">
                <p className="text-xs text-ink">
                  {quote.amountToFreeShippingPkr > 0 ? (
                    <>
                      Add{" "}
                      <strong className="text-plum">
                        {formatPkr(quote.amountToFreeShippingPkr)}
                      </strong>{" "}
                      more for complimentary delivery
                    </>
                  ) : (
                    <span className="font-medium text-available">
                      ✓ Your order qualifies for complimentary domestic delivery
                    </span>
                  )}
                </p>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-hairline/80">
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

            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span className="font-medium text-ink">
                  {formatPkr(quote.subtotalPkr)}
                </span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Delivery ({quote.shipping.city})</span>
                <span className="font-medium text-ink">
                  {quote.deliveryFeePkr === 0
                    ? "Free"
                    : formatPkr(quote.deliveryFeePkr)}
                </span>
              </div>
              <div className="flex justify-between border-t border-hairline pt-2 text-base font-bold text-ink">
                <span>Estimated Total</span>
                <span className="text-plum">{formatPkr(quote.totalPkr)}</span>
              </div>
            </div>

            {quote.hasBlockingConflicts ? (
              <p className="rounded bg-alert/10 px-3 py-2 text-xs font-medium text-alert">
                Some items changed availability or price. Review your bag before
                checkout.
              </p>
            ) : null}

            <Link
              href="/cart"
              onClick={closeMiniBag}
              className="inline-flex h-11 w-full items-center justify-center rounded-md bg-plum px-5 text-sm font-semibold text-ivory hover:bg-plum-hover"
            >
              Review bag &amp; checkout →
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}

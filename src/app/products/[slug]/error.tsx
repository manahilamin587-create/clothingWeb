"use client";

import Link from "next/link";

export default function ProductError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-alert">
        Temporarily Unavailable
      </p>
      <h1 className="mt-2 font-serif text-3xl font-semibold text-ink sm:text-4xl">
        We couldn&apos;t load this style right now
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        A temporary connection issue prevented loading live inventory and sizing
        details. Your shopping bag is preserved.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex h-11 items-center justify-center rounded-sm bg-plum px-6 text-xs font-semibold uppercase tracking-[0.14em] text-ivory transition-colors hover:bg-plum-hover"
        >
          Try Again
        </button>
        <Link
          href="/shop"
          className="inline-flex h-11 items-center justify-center rounded-sm border border-hairline bg-cream px-6 text-xs font-semibold uppercase tracking-[0.14em] text-ink hover:border-plum"
        >
          Browse Collection
        </Link>
      </div>
    </div>
  );
}

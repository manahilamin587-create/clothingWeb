import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6 sm:py-24">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-plum">
        404 · Page Not Found
      </p>
      <h1 className="mt-2 font-serif text-4xl font-semibold text-ink sm:text-5xl">
        We couldn&apos;t find that style or page
      </h1>
      <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted sm:text-base">
        The link may be outdated, or the style is currently unpublished. Browse
        our live ready-to-wear collection instead.
      </p>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link
          href="/shop"
          className="inline-flex h-11 items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory hover:bg-plum-hover"
        >
          Shop all styles
        </Link>
        <Link
          href="/"
          className="inline-flex h-11 items-center justify-center rounded-md border border-plum px-6 text-sm font-semibold text-plum hover:bg-blush"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}

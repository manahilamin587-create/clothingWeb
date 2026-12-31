import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Shop",
  description:
    "Browse the Loom & Petal ready-to-wear collection in cotton, lawn, cambric, and linen.",
};

interface ShopPageProps {
  searchParams: Promise<{ q?: string; category?: string }>;
}

async function ShopContent({ searchParams }: ShopPageProps) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const category =
    typeof params.category === "string" ? params.category.trim() : "";
  const hasFilters = query.length > 0 || category.length > 0;

  return (
    <>
      <div className="border-b border-hairline pb-5">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
          Collection
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-plum sm:text-4xl">
          {category ? category : "Shop All"}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted sm:text-base">
          Ready-to-wear styles priced in integer PKR with individual color and
          size availability.
        </p>

        {/* Working search form keeping q in URL */}
        <form
          action="/shop"
          method="GET"
          role="search"
          className="mt-5 flex flex-col gap-2 sm:max-w-md sm:flex-row"
        >
          {category ? (
            <input type="hidden" name="category" value={category} />
          ) : null}
          <label htmlFor="shop-search-input" className="sr-only">
            Search styles, fabric, or category
          </label>
          <input
            id="shop-search-input"
            name="q"
            type="search"
            defaultValue={query}
            maxLength={80}
            placeholder="Search by style, fabric, or category..."
            className="h-11 min-w-0 flex-1 rounded-md border border-hairline bg-white px-3.5 text-sm text-ink placeholder:text-muted"
          />
          <button
            type="submit"
            className="h-11 shrink-0 rounded-md bg-plum px-5 text-sm font-semibold text-ivory transition-colors hover:bg-plum-hover"
          >
            Search
          </button>
        </form>
      </div>

      {/* Honest Empty State (Phase 1.4 shell prior to database connection in 1.5-1.7) */}
      <section
        aria-labelledby="empty-catalog-heading"
        className="mt-8 rounded-2xl border border-hairline bg-cream px-5 py-12 text-center sm:px-10 sm:py-16"
      >
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-plum">
          Catalog Pending Database Setup
        </p>
        <h2
          id="empty-catalog-heading"
          className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl"
        >
          {hasFilters
            ? "No products loaded yet for your selection"
            : "The storefront catalog is not seeded yet"}
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted sm:text-base">
          {hasFilters ? (
            <>
              You searched for{" "}
              <span className="font-semibold text-ink">
                {[category, query].filter(Boolean).join(" · ")}
              </span>
              . Live database queries and the 23 published styles from{" "}
              <code className="rounded bg-ivory px-1.5 py-0.5 font-mono text-xs text-plum">
                Loom-Products.csv
              </code>{" "}
              will appear here once local PostgreSQL services and seed scripts
              are connected in Tasks 1.5–1.7.
            </>
          ) : (
            <>
              This is the Phase 1 storefront shell. Once local Supabase services,
              catalog tables, and the{" "}
              <code className="rounded bg-ivory px-1.5 py-0.5 font-mono text-xs text-plum">
                Loom-Products.csv
              </code>{" "}
              seed are completed, all 23 published styles (across Kurtas, Sets,
              Shirts, and Trousers) will render here directly from PostgreSQL.
            </>
          )}
        </p>

        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {hasFilters ? (
            <Link
              href="/shop"
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-plum px-5 text-sm font-semibold text-plum transition-colors hover:bg-blush"
            >
              Clear filters
            </Link>
          ) : null}
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory transition-colors hover:bg-plum-hover"
          >
            Back to Home
          </Link>
        </div>
      </section>
    </>
  );
}

function ShopFallback() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-8 w-40 rounded bg-cream" />
      <div className="h-4 w-72 rounded bg-cream" />
      <div className="mt-8 h-56 rounded-2xl bg-cream" />
    </div>
  );
}

export default function ShopPage({ searchParams }: ShopPageProps) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <Suspense fallback={<ShopFallback />}>
        <ShopContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

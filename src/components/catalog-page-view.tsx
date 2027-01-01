import Link from "next/link";
import {
  fetchAllPublishedProducts,
  filterAndSortCatalog,
  parseCatalogSearchParams,
} from "@/lib/catalog";
import {
  CatalogControls,
  CatalogPagination,
} from "@/components/catalog-browser";
import { ProductCard } from "@/components/product-card";
import { RetryButton } from "@/components/retry-button";

interface CatalogPageViewProps {
  title: string;
  description: string;
  basePath: string;
  lockedCategorySlug?: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function CatalogPageView({
  title,
  description,
  basePath,
  lockedCategorySlug,
  searchParams,
}: CatalogPageViewProps) {
  const rawParams = await searchParams;
  const filters = parseCatalogSearchParams(rawParams, lockedCategorySlug);

  let allPublished;
  try {
    allPublished = await fetchAllPublishedProducts();
  } catch {
    return (
      <section
        role="alert"
        className="border border-alert/30 bg-cream px-6 py-12 text-center"
      >
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-alert">
          Catalog Unavailable
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">
          We couldn&apos;t load the collection right now
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted">
          A temporary connection error occurred while reading the catalog. Try
          again in a moment.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <RetryButton />
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-sm border border-hairline bg-ivory px-5 text-xs font-semibold uppercase tracking-[0.12em] text-ink hover:border-plum"
          >
            Back to Home
          </Link>
        </div>
      </section>
    );
  }

  const result = filterAndSortCatalog(allPublished, filters);

  return (
    <div>
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="mb-5 text-xs text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="transition-colors hover:text-plum">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          {lockedCategorySlug ? (
            <>
              <li>
                <Link href="/shop" className="transition-colors hover:text-plum">
                  Shop
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="font-medium text-ink">
                {title}
              </li>
            </>
          ) : (
            <li aria-current="page" className="font-medium text-ink">
              Shop
            </li>
          )}
        </ol>
      </nav>

      {/* Editorial Collection Header */}
      <div className="border-b border-hairline pb-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-plum">
          {lockedCategorySlug ? "Collection" : "Ready-to-Wear"}
        </p>
        <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-serif text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            {title}
          </h1>
          <p
            data-testid="catalog-count"
            className="font-mono text-xs text-muted"
          >
            {result.totalItems}{" "}
            {result.totalItems === 1 ? "product" : "products"}
            {result.totalPages > 1
              ? ` · Page ${result.page} of ${result.totalPages}`
              : ""}
          </p>
        </div>
        <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
          {description}
        </p>

        <div className="mt-6">
          <CatalogControls
            basePath={basePath}
            lockedCategorySlug={lockedCategorySlug}
            filters={filters}
            facets={result.facets}
            totalItems={result.totalItems}
          />
        </div>
      </div>

      {result.items.length === 0 ? (
        <section
          aria-labelledby="empty-results-heading"
          className="mt-10 border border-hairline bg-cream/60 px-5 py-14 text-center sm:px-10 sm:py-20"
        >
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-plum">
            No Matching Styles
          </p>
          <h2
            id="empty-results-heading"
            className="mt-2 font-serif text-3xl font-semibold text-ink"
          >
            Nothing matched your current search or filters
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-muted sm:text-base">
            Try clearing your active filters, widening your price range, or
            exploring the full Loom &amp; Petal collection.
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={basePath}
              className="inline-flex h-11 items-center justify-center rounded-sm bg-plum px-6 text-xs font-semibold uppercase tracking-[0.14em] text-ivory hover:bg-plum-hover"
            >
              Clear filters
            </Link>
            <Link
              href="/shop"
              className="inline-flex h-11 items-center justify-center rounded-sm border border-plum px-6 text-xs font-semibold uppercase tracking-[0.14em] text-plum hover:bg-blush/60"
            >
              Browse all collections
            </Link>
          </div>
        </section>
      ) : (
        <>
          <section
            aria-label={`${title} product grid`}
            className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-4"
          >
            {result.items.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                preferredColor={filters.color}
                priority={index < 4}
              />
            ))}
          </section>

          <CatalogPagination
            basePath={basePath}
            lockedCategorySlug={lockedCategorySlug}
            filters={filters}
            page={result.page}
            totalPages={result.totalPages}
            totalItems={result.totalItems}
          />
        </>
      )}
    </div>
  );
}

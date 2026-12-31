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
        className="rounded-2xl border border-alert/30 bg-cream px-6 py-12 text-center"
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
            className="inline-flex h-11 items-center justify-center rounded-md border border-hairline bg-ivory px-5 text-sm font-medium text-ink hover:border-plum"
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
      <div className="border-b border-hairline pb-5">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
          {lockedCategorySlug ? "Collection" : "Ready-to-Wear Catalog"}
        </p>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-serif text-3xl font-semibold text-plum sm:text-4xl">
            {title}
          </h1>
          <p
            data-testid="catalog-count"
            className="font-mono text-xs text-muted"
          >
            {result.totalItems} published{" "}
            {result.totalItems === 1 ? "style" : "styles"}
            {result.totalPages > 1
              ? ` · Page ${result.page} of ${result.totalPages}`
              : ""}
          </p>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-muted sm:text-base">
          {description}
        </p>

        <div className="mt-5">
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
          className="mt-8 rounded-2xl border border-hairline bg-cream px-5 py-12 text-center sm:px-10 sm:py-16"
        >
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-plum">
            No Matching Styles
          </p>
          <h2
            id="empty-results-heading"
            className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl"
          >
            Nothing matched your current search or filters
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-muted sm:text-base">
            Try clearing your active filters, broadening your price range, or
            browsing the full Loom &amp; Petal collection.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={basePath}
              className="inline-flex h-11 items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory hover:bg-plum-hover"
            >
              Clear filters
            </Link>
            <Link
              href="/shop"
              className="inline-flex h-11 items-center justify-center rounded-md border border-plum px-6 text-sm font-semibold text-plum hover:bg-blush"
            >
              Browse all collections
            </Link>
          </div>
        </section>
      ) : (
        <>
          <section
            aria-label={`${title} product grid`}
            className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4"
          >
            {result.items.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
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

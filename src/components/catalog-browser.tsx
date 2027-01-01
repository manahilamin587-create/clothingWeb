"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type {
  CatalogFacets,
  CatalogFilterInput,
  SortOption,
} from "@/lib/catalog";

interface CatalogBrowserProps {
  basePath: string;
  lockedCategorySlug?: string;
  filters: CatalogFilterInput;
  facets: CatalogFacets;
  totalItems: number;
  page: number;
  totalPages: number;
}

function buildFilterUrl(
  basePath: string,
  next: CatalogFilterInput,
  lockedCategorySlug?: string,
): string {
  const params = new URLSearchParams();
  const q = next.q?.replace(/\s+/g, " ").trim().slice(0, 80);
  if (q) params.set("q", q);
  if (!lockedCategorySlug && next.category) params.set("category", next.category);
  if (next.size) params.set("size", next.size);
  if (next.color) params.set("color", next.color);
  if (next.fabric) params.set("fabric", next.fabric);
  if (next.inStock) params.set("inStock", "1");
  if (next.minPrice != null && Number.isFinite(next.minPrice)) {
    params.set("minPrice", String(next.minPrice));
  }
  if (next.maxPrice != null && Number.isFinite(next.maxPrice)) {
    params.set("maxPrice", String(next.maxPrice));
  }
  if (next.sort && next.sort !== "newest") params.set("sort", next.sort);
  if (next.page && next.page > 1) params.set("page", String(next.page));

  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function CatalogControls({
  basePath,
  lockedCategorySlug,
  filters,
  facets,
  totalItems,
}: Omit<CatalogBrowserProps, "page" | "totalPages">) {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState(filters.q ?? "");
  const [prevFilterQ, setPrevFilterQ] = useState(filters.q ?? "");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  if ((filters.q ?? "") !== prevFilterQ) {
    setPrevFilterQ(filters.q ?? "");
    setSearchInput(filters.q ?? "");
  }

  const navigateWith = (patch: Partial<CatalogFilterInput>) => {
    const merged: CatalogFilterInput = {
      ...filters,
      ...patch,
      page: 1, // Always reset pagination after a filter/sort change (Task 2.4)
    };
    router.push(buildFilterUrl(basePath, merged, lockedCategorySlug));
  };

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = searchInput.replace(/\s+/g, " ").trim().slice(0, 80);
    navigateWith({ q: cleaned || undefined });
  };

  const activeChips: { label: string; onRemove: () => void }[] = [];
  if (filters.q) {
    activeChips.push({
      label: `Search: "${filters.q}"`,
      onRemove: () => navigateWith({ q: undefined }),
    });
  }
  if (!lockedCategorySlug && filters.category) {
    activeChips.push({
      label: `Category: ${filters.category}`,
      onRemove: () => navigateWith({ category: undefined }),
    });
  }
  if (filters.color) {
    activeChips.push({
      label: `Color: ${filters.color}`,
      onRemove: () => navigateWith({ color: undefined }),
    });
  }
  if (filters.size) {
    activeChips.push({
      label: `Size: ${filters.size}`,
      onRemove: () => navigateWith({ size: undefined }),
    });
  }
  if (filters.fabric) {
    activeChips.push({
      label: `Fabric: ${filters.fabric}`,
      onRemove: () => navigateWith({ fabric: undefined }),
    });
  }
  if (filters.inStock) {
    activeChips.push({
      label: "In stock only",
      onRemove: () => navigateWith({ inStock: false }),
    });
  }
  if (filters.minPrice != null) {
    activeChips.push({
      label: `Min PKR ${filters.minPrice}`,
      onRemove: () => navigateWith({ minPrice: null }),
    });
  }
  if (filters.maxPrice != null) {
    activeChips.push({
      label: `Max PKR ${filters.maxPrice}`,
      onRemove: () => navigateWith({ maxPrice: null }),
    });
  }

  return (
    <div className="space-y-4">
      {/* Top row: search + mobile filter toggle + sort */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <form
          onSubmit={handleSearchSubmit}
          role="search"
          className="flex flex-1 gap-2 md:max-w-md"
        >
          <label htmlFor="catalog-search" className="sr-only">
            Search styles, fabric, or category
          </label>
          <div className="relative flex-1">
            <input
              id="catalog-search"
              name="q"
              type="search"
              maxLength={80}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search styles, fabric, category..."
              className="h-11 w-full rounded-md border border-hairline bg-white pl-3.5 pr-9 text-sm text-ink placeholder:text-muted"
            />
            {searchInput ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchInput("");
                  navigateWith({ q: undefined });
                }}
                className="absolute inset-y-0 right-1.5 my-auto inline-flex h-8 w-8 items-center justify-center rounded text-muted hover:bg-cream hover:text-ink"
              >
                ×
              </button>
            ) : null}
          </div>
          <button
            type="submit"
            className="h-11 shrink-0 rounded-md bg-plum px-4 text-sm font-semibold text-ivory hover:bg-plum-hover"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            aria-expanded={mobileFiltersOpen}
            aria-controls="catalog-filter-panel"
            className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-md border border-plum bg-cream px-3.5 text-sm font-semibold text-plum hover:bg-blush md:flex-none"
          >
            <span>Filters</span>
            {activeChips.length > 0 ? (
              <span className="rounded-full bg-plum px-1.5 py-0.5 font-mono text-xs text-ivory">
                {activeChips.length}
              </span>
            ) : null}
          </button>

          <div className="flex flex-1 items-center gap-2 md:flex-none">
            <label htmlFor="catalog-sort" className="sr-only">
              Sort products
            </label>
            <select
              id="catalog-sort"
              aria-label="Sort products"
              value={filters.sort ?? "newest"}
              onChange={(e) =>
                navigateWith({ sort: e.target.value as SortOption })
              }
              className="h-11 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink md:w-48"
            >
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Expandable Filter Panel */}
      {mobileFiltersOpen ? (
        <div
          id="catalog-filter-panel"
          className="animate-fade-in border border-hairline bg-cream/85 p-4 sm:p-5"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {!lockedCategorySlug ? (
              <div>
                <label
                  htmlFor="filter-category"
                  className="block text-xs font-semibold uppercase tracking-wider text-muted"
                >
                  Category
                </label>
                <select
                  id="filter-category"
                  value={filters.category ?? ""}
                  onChange={(e) =>
                    navigateWith({ category: e.target.value || undefined })
                  }
                  className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink"
                >
                  <option value="">All categories</option>
                  {facets.categories.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {cat.name} ({cat.count})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="filter-color"
                className="block text-xs font-semibold uppercase tracking-wider text-muted"
              >
                Color
              </label>
              <select
                id="filter-color"
                value={filters.color ?? ""}
                onChange={(e) =>
                  navigateWith({ color: e.target.value || undefined })
                }
                className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink"
              >
                <option value="">All colors</option>
                {facets.colors.map((color) => (
                  <option key={color} value={color}>
                    {color}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-size"
                className="block text-xs font-semibold uppercase tracking-wider text-muted"
              >
                Size
              </label>
              <select
                id="filter-size"
                value={filters.size ?? ""}
                onChange={(e) =>
                  navigateWith({ size: e.target.value || undefined })
                }
                className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink"
              >
                <option value="">All sizes</option>
                {facets.sizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-fabric"
                className="block text-xs font-semibold uppercase tracking-wider text-muted"
              >
                Fabric
              </label>
              <select
                id="filter-fabric"
                value={filters.fabric ?? ""}
                onChange={(e) =>
                  navigateWith({ fabric: e.target.value || undefined })
                }
                className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink"
              >
                <option value="">All fabrics</option>
                {facets.fabrics.map((fabric) => (
                  <option key={fabric} value={fabric}>
                    {fabric}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-min-price"
                className="block text-xs font-semibold uppercase tracking-wider text-muted"
              >
                Min Price (PKR)
              </label>
              <input
                id="filter-min-price"
                type="number"
                min={0}
                step={100}
                defaultValue={filters.minPrice ?? ""}
                placeholder={String(facets.minPricePkr)}
                onBlur={(e) => {
                  const val = e.target.value.trim();
                  navigateWith({
                    minPrice: val && /^\d+$/.test(val) ? Number(val) : null,
                  });
                }}
                className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink"
              />
            </div>

            <div>
              <label
                htmlFor="filter-max-price"
                className="block text-xs font-semibold uppercase tracking-wider text-muted"
              >
                Max Price (PKR)
              </label>
              <input
                id="filter-max-price"
                type="number"
                min={0}
                step={100}
                defaultValue={filters.maxPrice ?? ""}
                placeholder={String(facets.maxPricePkr)}
                onBlur={(e) => {
                  const val = e.target.value.trim();
                  navigateWith({
                    maxPrice: val && /^\d+$/.test(val) ? Number(val) : null,
                  });
                }}
                className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3 text-sm text-ink"
              />
            </div>

            <div className="flex items-end">
              <label className="inline-flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-md border border-hairline bg-white px-3 text-sm font-medium text-ink">
                <input
                  id="filter-in-stock"
                  type="checkbox"
                  checked={Boolean(filters.inStock)}
                  onChange={(e) =>
                    navigateWith({ inStock: e.target.checked })
                  }
                  className="h-4 w-4 accent-plum"
                />
                <span>In stock only</span>
              </label>
            </div>

            <div className="flex items-end">
              <Link
                href={basePath}
                className="inline-flex h-11 w-full items-center justify-center rounded-md border border-plum px-4 text-sm font-semibold text-plum hover:bg-blush"
              >
                Reset all
              </Link>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted">
            Color, size, and availability filters match the exact selected size
            and color ({totalItems}{" "}
            {totalItems === 1 ? "product" : "products"} matched).
          </p>
        </div>
      ) : null}

      {/* Active Filter Chips */}
      {activeChips.length > 0 ? (
        <div
          aria-label="Active filters"
          className="flex flex-wrap items-center gap-2"
        >
          {activeChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={chip.onRemove}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-plum/30 bg-blush/70 px-3 py-1 text-xs font-medium text-ink hover:border-plum"
            >
              <span>{chip.label}</span>
              <span aria-hidden="true" className="font-bold text-plum">
                ×
              </span>
            </button>
          ))}
          <Link
            href={basePath}
            className="text-xs font-semibold text-plum underline underline-offset-4 hover:text-plum-hover"
          >
            Clear filters
          </Link>
        </div>
      ) : null}
    </div>
  );
}

export function CatalogPagination({
  basePath,
  lockedCategorySlug,
  filters,
  page,
  totalPages,
  totalItems,
}: Omit<CatalogBrowserProps, "facets">) {
  if (totalPages <= 1) return null;

  const prevUrl =
    page > 1
      ? buildFilterUrl(basePath, { ...filters, page: page - 1 }, lockedCategorySlug)
      : null;
  const nextUrl =
    page < totalPages
      ? buildFilterUrl(basePath, { ...filters, page: page + 1 }, lockedCategorySlug)
      : null;

  return (
    <nav
      aria-label="Catalog pagination"
      className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6"
    >
      <p className="font-mono text-xs text-muted">
        Page {page} of {totalPages} · {totalItems}{" "}
        {totalItems === 1 ? "product" : "products"}
      </p>

      <div className="flex items-center gap-2">
        {prevUrl ? (
          <Link
            href={prevUrl}
            className="inline-flex h-11 items-center justify-center rounded-md border border-hairline bg-cream px-4 text-sm font-medium text-ink hover:border-plum hover:bg-blush"
          >
            ← Previous
          </Link>
        ) : (
          <span
            aria-disabled="true"
            className="inline-flex h-11 items-center justify-center rounded-md border border-hairline bg-cream/50 px-4 text-sm font-medium text-muted opacity-60"
          >
            ← Previous
          </span>
        )}

        {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((p) => {
          const isCurrent = p === page;
          return (
            <Link
              key={p}
              href={buildFilterUrl(basePath, { ...filters, page: p }, lockedCategorySlug)}
              aria-current={isCurrent ? "page" : undefined}
              className={`inline-flex h-11 min-w-11 items-center justify-center rounded-md px-3 font-mono text-sm font-semibold ${
                isCurrent
                  ? "bg-plum text-ivory"
                  : "border border-hairline bg-cream text-ink hover:border-plum"
              }`}
            >
              {p}
            </Link>
          );
        })}

        {nextUrl ? (
          <Link
            href={nextUrl}
            className="inline-flex h-11 items-center justify-center rounded-md border border-hairline bg-cream px-4 text-sm font-medium text-ink hover:border-plum hover:bg-blush"
          >
            Next →
          </Link>
        ) : (
          <span
            aria-disabled="true"
            className="inline-flex h-11 items-center justify-center rounded-md border border-hairline bg-cream/50 px-4 text-sm font-medium text-muted opacity-60"
          >
            Next →
          </span>
        )}
      </div>
    </nav>
  );
}

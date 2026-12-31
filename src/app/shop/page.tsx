import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import {
  PRODUCT_IMAGE_HEIGHT,
  PRODUCT_IMAGE_WIDTH,
  resolveSafeMediaPath,
} from "@/lib/media";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Shop",
  description:
    "Browse the Loom & Petal ready-to-wear collection in cotton, lawn, cambric, and linen.",
};

interface ShopPageProps {
  searchParams: Promise<{ q?: string; category?: string }>;
}

interface CatalogPreviewProduct {
  id: string;
  slug: string;
  name: string;
  fabric: string;
  categories: { name: string; slug: string } | { name: string; slug: string }[] | null;
  variants: { price_pkr: number; stock: number; color: string }[];
  product_images: { path: string; alt: string; sort_position: number }[];
}

function getCategoryName(
  cat: CatalogPreviewProduct["categories"],
): string {
  if (!cat) return "";
  return Array.isArray(cat) ? (cat[0]?.name ?? "") : cat.name;
}

async function ShopContent({ searchParams }: ShopPageProps) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const category =
    typeof params.category === "string" ? params.category.trim() : "";
  const hasFilters = query.length > 0 || category.length > 0;

  let products: CatalogPreviewProduct[] = [];
  let dbUnavailable = false;

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("products")
      .select(
        "id, slug, name, fabric, categories(name, slug), variants(price_pkr, stock, color), product_images(path, alt, sort_position)",
      )
      .eq("status", "published")
      .order("name", { ascending: true });

    if (error) {
      dbUnavailable = true;
    } else {
      products = (data ?? []) as CatalogPreviewProduct[];
    }
  } catch {
    dbUnavailable = true;
  }

  const filtered = products.filter((product) => {
    const catName = getCategoryName(product.categories);
    if (category && catName.toLowerCase() !== category.toLowerCase()) {
      return false;
    }
    if (query) {
      const needle = query.toLowerCase();
      return (
        product.name.toLowerCase().includes(needle) ||
        product.fabric.toLowerCase().includes(needle) ||
        catName.toLowerCase().includes(needle)
      );
    }
    return true;
  });

  return (
    <>
      <div className="border-b border-hairline pb-5">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
          Collection
        </p>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-serif text-3xl font-semibold text-plum sm:text-4xl">
            {category ? category : "Shop All"}
          </h1>
          <p
            data-testid="catalog-count"
            className="font-mono text-xs text-muted"
          >
            {filtered.length} published {filtered.length === 1 ? "style" : "styles"}
          </p>
        </div>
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
          {hasFilters ? (
            <Link
              href="/shop"
              className="inline-flex h-11 shrink-0 items-center justify-center rounded-md border border-plum px-4 text-sm font-semibold text-plum hover:bg-blush"
            >
              Clear filters
            </Link>
          ) : null}
        </form>
      </div>

      {dbUnavailable || filtered.length === 0 ? (
        <section
          aria-labelledby="empty-catalog-heading"
          className="mt-8 rounded-2xl border border-hairline bg-cream px-5 py-12 text-center sm:px-10 sm:py-16"
        >
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-plum">
            {dbUnavailable ? "Catalog Temporarily Unavailable" : "No Matching Styles"}
          </p>
          <h2
            id="empty-catalog-heading"
            className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl"
          >
            {dbUnavailable
              ? "Unable to reach the catalog right now"
              : "No published styles match your selection"}
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted sm:text-base">
            {dbUnavailable
              ? "Check your Supabase environment configuration and try again."
              : "Try clearing your filters or searching by fabric (Cotton, Lawn, Linen, Cambric) or style name."}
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
      ) : (
        <section
          aria-label="Published catalog preview"
          className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4"
        >
          {filtered.map((product) => {
            const sortedImages = [...(product.product_images ?? [])].sort(
              (a, b) => a.sort_position - b.sort_position,
            );
            const cover = sortedImages[0];
            const imagePath = resolveSafeMediaPath(cover?.path);
            const imageAlt = cover?.alt ?? `${product.name} preview`;
            const minPrice =
              product.variants.length > 0
                ? Math.min(...product.variants.map((v) => v.price_pkr))
                : 0;
            const totalStock = product.variants.reduce(
              (sum, v) => sum + v.stock,
              0,
            );
            const colors = Array.from(
              new Set(product.variants.map((v) => v.color)),
            );

            return (
              <article
                key={product.id}
                data-testid="product-card"
                className="flex flex-col overflow-hidden rounded-xl border border-hairline bg-cream"
              >
                <div className="relative aspect-[4/5] w-full overflow-hidden bg-blush/40">
                  <Image
                    src={imagePath}
                    alt={imageAlt}
                    width={PRODUCT_IMAGE_WIDTH}
                    height={PRODUCT_IMAGE_HEIGHT}
                    className="h-full w-full object-cover"
                  />
                  {totalStock === 0 ? (
                    <span className="absolute top-2.5 left-2.5 rounded bg-alert px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-ivory">
                      Sold out
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-1 flex-col p-3.5 sm:p-4">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    {getCategoryName(product.categories)} · {product.fabric}
                  </p>
                  <h2 className="mt-1 font-serif text-lg font-semibold leading-snug text-ink">
                    {product.name}
                  </h2>
                  <p className="mt-1.5 text-sm font-bold text-plum">
                    PKR {minPrice.toLocaleString("en-PK")}
                  </p>
                  <p className="mt-auto pt-2 text-xs text-muted">
                    {colors.join(" / ")} ·{" "}
                    {totalStock > 0 ? "In stock" : "Out of stock"}
                  </p>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </>
  );
}

function ShopFallback() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-8 w-40 rounded bg-cream" />
      <div className="h-4 w-72 rounded bg-cream" />
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="aspect-[4/5] rounded-xl bg-cream" />
        ))}
      </div>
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

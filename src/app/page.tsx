import Link from "next/link";
import { Suspense } from "react";
import {
  fetchAllPublishedProducts,
  fetchCategories,
  type CatalogProduct,
} from "@/lib/catalog";
import { ProductCard } from "@/components/product-card";
import { SafeProductImage } from "@/components/safe-product-image";

const CATEGORY_NOTES: Record<string, string> = {
  kurtas: "Band collars, front pleats, and breathable everyday cuts.",
  sets: "Matched tunics and relaxed trousers in lawn, cotton, and linen.",
  shirts: "Boxy camp collars, wrap ties, and striped cambric silhouettes.",
  trousers: "Straight, wide, tapered, and pull-on lounge fits.",
};

async function HomeCatalogSections() {
  let products: CatalogProduct[] = [];
  let categories: { id: string; slug: string; name: string; sortOrder: number }[] =
    [];

  try {
    [products, categories] = await Promise.all([
      fetchAllPublishedProducts(),
      fetchCategories(),
    ]);
  } catch {
    return (
      <div className="mt-10 rounded-xl border border-hairline bg-cream p-6 text-center text-sm text-muted">
        Catalog highlights are loading shortly.{" "}
        <Link href="/shop" className="font-semibold text-plum underline">
          Open the shop
        </Link>
        .
      </div>
    );
  }

  const featured = products.filter((p) => p.isFeatured).slice(0, 4);
  const featuredIds = new Set(featured.map((p) => p.id));
  const newArrivals = products
    .filter((p) => !featuredIds.has(p.id))
    .slice(0, 4);

  const countByCategory = new Map<string, number>();
  for (const p of products) {
    countByCategory.set(
      p.category.slug,
      (countByCategory.get(p.category.slug) ?? 0) + 1,
    );
  }

  return (
    <>
      {/* Four Category Tiles */}
      <section aria-labelledby="categories-heading" className="mt-10 sm:mt-14">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
              Silhouettes
            </p>
            <h2
              id="categories-heading"
              className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl"
            >
              Shop by category
            </h2>
          </div>
          <Link
            href="/shop"
            className="text-sm font-semibold text-plum hover:underline"
          >
            View all ({products.length}) →
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/collections/${cat.slug}`}
              className="group flex flex-col justify-between rounded-xl border border-hairline bg-cream p-4 transition-colors hover:border-plum hover:bg-blush/60 sm:p-5"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-serif text-xl font-semibold text-plum">
                    {cat.name}
                  </h3>
                  <span className="font-mono text-xs text-muted">
                    {countByCategory.get(cat.slug) ?? 0}
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted">
                  {CATEGORY_NOTES[cat.slug] ??
                    `Browse published ${cat.name.toLowerCase()}.`}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center text-xs font-semibold uppercase tracking-[0.12em] text-ink group-hover:text-plum">
                Explore <span aria-hidden="true" className="ml-1">→</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Styles (Dynamic from DB is_featured = true) */}
      {featured.length > 0 ? (
        <section
          aria-labelledby="featured-heading"
          data-testid="featured-section"
          className="mt-12 sm:mt-16"
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                Editor&apos;s Selection
              </p>
              <h2
                id="featured-heading"
                className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl"
              >
                Featured styles
              </h2>
            </div>
            <Link
              href="/shop"
              className="text-sm font-semibold text-plum hover:underline"
            >
              Shop collection →
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ) : null}

      {/* New Arrivals */}
      {newArrivals.length > 0 ? (
        <section
          aria-labelledby="arrivals-heading"
          className="mt-12 sm:mt-16"
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                Latest Dispatch
              </p>
              <h2
                id="arrivals-heading"
                className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl"
              >
                New arrivals
              </h2>
            </div>
            <Link
              href="/shop?sort=newest"
              className="text-sm font-semibold text-plum hover:underline"
            >
              See newest →
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

function HomeCatalogFallback() {
  return (
    <div className="mt-10 animate-pulse space-y-8">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 rounded-xl bg-cream" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="aspect-[4/5] rounded-xl bg-cream" />
        ))}
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
      {/* Primary Editorial Hero with Product Image */}
      <section
        aria-labelledby="collection-story-heading"
        className="overflow-hidden rounded-2xl bg-plum text-ivory shadow-sm"
      >
        <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:p-14">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-blush">
              Lahore Ready-to-Wear · Collection 01
            </p>
            <h1
              id="collection-story-heading"
              className="mt-3 font-serif text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl"
            >
              The Summer Loom
              <span className="block italic text-blush">
                Cut for quiet warmth.
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-ivory/90 sm:text-lg">
              Small-batch kurtas, two-piece sets, shirts, and tailored trousers
              woven in breathable cotton, lawn, cambric, and linen. Sized clearly
              from S to L with per-size stock and straightforward cash on
              delivery.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/shop"
                className="inline-flex min-h-12 items-center justify-center rounded-md bg-ivory px-7 py-3 text-base font-semibold text-plum transition-colors hover:bg-blush"
              >
                Shop now
                <span aria-hidden="true" className="ml-2">
                  →
                </span>
              </Link>
              <span className="text-sm text-blush">
                PKR 250 delivery · Free on orders PKR 7,000+
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Link
              href="/products/noor-cotton-kurta"
              className="group relative mx-auto block max-w-xs overflow-hidden rounded-xl border border-blush/30 bg-plum-hover shadow-md"
            >
              <div className="aspect-[4/5] w-full">
                <SafeProductImage
                  src="/images/products/noor-cotton-kurta-indigo-front.svg"
                  alt="Noor Cotton Kurta in Indigo — featured hero look"
                  priority
                  sizes="(max-width: 1024px) 320px, 380px"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </div>
              <div className="flex items-center justify-between bg-plum-hover/95 px-4 py-3 text-xs text-ivory">
                <span className="font-serif text-base font-medium">
                  Noor Cotton Kurta
                </span>
                <span className="font-mono text-blush">PKR 3,200 →</span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Dynamic Database-Backed Categories, Featured & New Arrivals */}
      <Suspense fallback={<HomeCatalogFallback />}>
        <HomeCatalogSections />
      </Suspense>

      {/* Short Delivery & Returns Summary */}
      <section
        aria-label="Delivery and returns summary"
        className="mt-12 rounded-xl border border-hairline bg-cream p-5 sm:mt-16 sm:p-7"
      >
        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <h2 className="font-serif text-lg font-semibold text-plum">
              Guest Cash on Delivery
            </h2>
            <p className="mt-1 text-sm text-muted">
              Check out without creating an account across Lahore, Karachi, and
              Islamabad.{" "}
              <Link href="/shipping" className="font-semibold text-plum hover:underline">
                Delivery details
              </Link>
            </p>
          </div>
          <div>
            <h2 className="font-serif text-lg font-semibold text-plum">
              Transparent PKR Pricing
            </h2>
            <p className="mt-1 text-sm text-muted">
              Flat PKR 250 shipping below PKR 7,000, and free delivery at PKR
              7,000 or more. Use{" "}
              <code className="rounded bg-ivory px-1 font-mono text-xs text-plum">
                WELCOME10
              </code>{" "}
              for 10% off demo orders.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-lg font-semibold text-plum">
              7-Day Demo Returns
            </h2>
            <p className="mt-1 text-sm text-muted">
              Clear garment measurements in centimetres and an easy return flow
              for unworn pieces.{" "}
              <Link href="/returns" className="font-semibold text-plum hover:underline">
                Return policy
              </Link>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

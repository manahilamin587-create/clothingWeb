import Link from "next/link";
import {
  fetchAllPublishedProducts,
  fetchCategories,
  type CatalogProduct,
} from "@/lib/catalog";
import { formatPkr } from "@/lib/pricing";
import { fetchPublicStoreRules } from "@/lib/store-rules";
import { fetchStoreSettings } from "@/lib/store-settings";
import { ProductCard } from "@/components/product-card";
import { SafeProductImage } from "@/components/safe-product-image";

const CATEGORY_NOTES: Record<string, string> = {
  kurtas: "Breathable everyday kurtas",
  sets: "Matched tunics & trousers",
  shirts: "Relaxed cotton & cambric tops",
  trousers: "Straight, wide & tapered fits",
};

function selectHeroProduct(products: CatalogProduct[]): CatalogProduct | null {
  const featuredInStock = products.find(
    (p) => p.isFeatured && p.totalStock > 0,
  );
  if (featuredInStock) return featuredInStock;
  const anyInStock = products.find((p) => p.totalStock > 0);
  return anyInStock ?? null;
}

export default async function HomePage() {
  const [settings, rules, catalogResult] = await Promise.all([
    fetchStoreSettings(),
    fetchPublicStoreRules(),
    Promise.all([fetchAllPublishedProducts(), fetchCategories()])
      .then(([products, categories]) => ({ products, categories, ok: true }))
      .catch(() => ({
        products: [] as CatalogProduct[],
        categories: [] as { id: string; slug: string; name: string; sortOrder: number }[],
        ok: false,
      })),
  ]);

  const { products, categories } = catalogResult;
  const heroProduct = selectHeroProduct(products);

  const featured = products.filter((p) => p.isFeatured).slice(0, 4);
  const featuredIds = new Set(featured.map((p) => p.id));
  const newArrivals = products
    .filter((p) => !featuredIds.has(p.id))
    .slice(0, 4);

  const categoryCover = new Map<string, CatalogProduct>();
  const countByCategory = new Map<string, number>();
  for (const p of products) {
    countByCategory.set(
      p.category.slug,
      (countByCategory.get(p.category.slug) ?? 0) + 1,
    );
    if (!categoryCover.has(p.category.slug)) {
      categoryCover.set(p.category.slug, p);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      {/* First-Screen Garment-Led Hero (390px garment visible above fold, 1440px generous editorial framing) */}
      <section
        aria-labelledby="collection-story-heading"
        className="overflow-hidden rounded-2xl bg-plum text-ivory shadow-sm"
      >
        <div className="grid items-center gap-5 p-4 sm:gap-8 sm:p-8 lg:grid-cols-12 lg:p-12">
          {/* Garment photo appears FIRST on mobile so it lands inside the initial 390px viewport */}
          <div className="order-first lg:order-last lg:col-span-6">
            {heroProduct ? (
              <Link
                href={`/products/${heroProduct.slug}`}
                data-testid="hero-product-card"
                className="group relative mx-auto block max-w-[260px] overflow-hidden rounded-xl border border-blush/30 bg-plum-hover shadow-md sm:max-w-xs lg:max-w-md"
              >
                <div className="aspect-[4/5] w-full">
                  <SafeProductImage
                    src={heroProduct.coverImage.path}
                    alt={heroProduct.coverImage.alt}
                    priority
                    sizes="(max-width: 640px) 260px, (max-width: 1024px) 320px, 448px"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 bg-plum-hover/95 px-3.5 py-2.5 text-xs text-ivory">
                  <span className="truncate font-serif text-base font-medium">
                    {heroProduct.name}
                  </span>
                  <span
                    data-testid="hero-product-price"
                    className="shrink-0 font-mono text-blush"
                  >
                    {formatPkr(heroProduct.minPricePkr)} →
                  </span>
                </div>
              </Link>
            ) : (
              <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-xl border border-blush/30 bg-plum-hover p-8 text-center">
                <p className="font-serif text-2xl font-semibold text-ivory">
                  Seasonal Collection
                </p>
                <p className="mt-2 text-sm text-blush">
                  Explore available pieces in our shop.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-6">
            <h1
              id="collection-story-heading"
              className="font-serif text-3xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl"
            >
              {settings.hero_title || "The Summer Loom"}
            </h1>
            <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-ivory/90 sm:mt-4 sm:text-lg">
              {settings.hero_body ||
                "Light cotton kurtas and matching sets for warmer days."}
            </p>

            <div className="mt-4 flex flex-col gap-2.5 sm:mt-7 sm:flex-row sm:items-center sm:gap-4">
              <Link
                href="/shop"
                className="inline-flex min-h-11 items-center justify-center rounded-md bg-ivory px-6 py-2.5 text-sm font-semibold text-plum transition-colors hover:bg-blush sm:min-h-12 sm:px-7 sm:text-base"
              >
                Shop the collection
                <span aria-hidden="true" className="ml-2">
                  →
                </span>
              </Link>
              <span
                data-testid="hero-delivery-summary"
                className="text-xs text-blush sm:text-sm"
              >
                {rules.deliverySummary}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Four Photographic Category Tiles (hidden if catalog failed/empty) */}
      {categories.length > 0 ? (
        <section aria-labelledby="categories-heading" className="mt-10 sm:mt-14">
          <div className="flex items-end justify-between gap-4">
            <h2
              id="categories-heading"
              className="font-serif text-2xl font-semibold text-ink sm:text-3xl"
            >
              Shop by category
            </h2>
            <Link
              href="/shop"
              className="text-sm font-semibold text-plum hover:underline"
            >
              View all ({products.length}) →
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {categories.map((cat) => {
              const cover = categoryCover.get(cat.slug);
              return (
                <Link
                  key={cat.id}
                  href={`/collections/${cat.slug}`}
                  className="group overflow-hidden rounded-xl border border-hairline bg-cream transition-colors hover:border-plum"
                >
                  {cover ? (
                    <div className="aspect-[4/5] w-full overflow-hidden bg-ivory">
                      <SafeProductImage
                        src={cover.coverImage.path}
                        alt={`${cat.name} — ${cover.name}`}
                        sizes="(max-width: 640px) 50vw, 25vw"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                  ) : null}
                  <div className="p-3.5 sm:p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-serif text-lg font-semibold text-plum sm:text-xl">
                        {cat.name}
                      </h3>
                      <span className="font-mono text-xs text-muted">
                        {countByCategory.get(cat.slug) ?? 0}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted sm:text-sm">
                      {CATEGORY_NOTES[cat.slug] ?? `Browse ${cat.name.toLowerCase()}.`}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Featured Picks */}
      {featured.length > 0 ? (
        <section
          aria-labelledby="featured-heading"
          data-testid="featured-section"
          className="mt-12 sm:mt-16"
        >
          <div className="flex items-end justify-between gap-4">
            <h2
              id="featured-heading"
              className="font-serif text-2xl font-semibold text-ink sm:text-3xl"
            >
              Featured picks
            </h2>
            <Link
              href="/shop"
              className="text-sm font-semibold text-plum hover:underline"
            >
              Shop all →
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ) : null}

      {/* New Arrivals (shown once, no redundant label) */}
      {newArrivals.length > 0 ? (
        <section
          aria-labelledby="arrivals-heading"
          className="mt-12 sm:mt-16"
        >
          <div className="flex items-end justify-between gap-4">
            <h2
              id="arrivals-heading"
              className="font-serif text-2xl font-semibold text-ink sm:text-3xl"
            >
              New arrivals
            </h2>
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

      {/* Concise Dynamic Shipping & Returns Summary */}
      <section
        aria-label="Delivery and returns summary"
        className="mt-12 rounded-xl border border-hairline bg-cream p-5 sm:mt-16 sm:p-6"
      >
        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <h2 className="font-serif text-lg font-semibold text-plum">
              Guest Cash on Delivery
            </h2>
            <p className="mt-1 text-sm text-muted">
              Order without an account across{" "}
              {rules.supportedCities.length > 0
                ? rules.supportedCities.join(", ")
                : "supported cities"}
              .{" "}
              <Link
                href="/shipping"
                className="font-semibold text-plum hover:underline"
              >
                Delivery details
              </Link>
            </p>
          </div>

          <div>
            <h2 className="font-serif text-lg font-semibold text-plum">
              Clear PKR Delivery
            </h2>
            <p
              data-testid="home-promo-summary"
              className="mt-1 text-sm text-muted"
            >
              {rules.deliverySummary}.{" "}
              {rules.activePromo ? (
                <>
                  Use{" "}
                  <code className="rounded bg-ivory px-1 font-mono text-xs text-plum">
                    {rules.activePromo.code}
                  </code>{" "}
                  for {rules.activePromo.percentage}% off.
                </>
              ) : (
                "All prices in PKR."
              )}
            </p>
          </div>

          <div>
            <h2 className="font-serif text-lg font-semibold text-plum">
              7-Day Demo Returns
            </h2>
            <p className="mt-1 text-sm text-muted">
              Garment measurements in centimetres and straightforward returns
              for unworn pieces.{" "}
              <Link
                href="/returns"
                className="font-semibold text-plum hover:underline"
              >
                Return policy
              </Link>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

import Link from "next/link";
import {
  fetchAllPublishedProducts,
  fetchCategories,
  type CatalogProduct,
} from "@/lib/catalog";
import {
  CATEGORY_CAMPAIGN_BY_SLUG,
  DEMO_CAMPAIGN_CONCEPT_ASSETS,
} from "@/lib/demo-assets";
import { formatPkr } from "@/lib/pricing";
import { fetchPublicStoreRules } from "@/lib/store-rules";
import { fetchStoreSettings } from "@/lib/store-settings";
import { ProductCard } from "@/components/product-card";
import { SafeProductImage } from "@/components/safe-product-image";

const CATEGORY_NOTES: Record<string, string> = {
  kurtas: "Breathable everyday kurtas",
  sets: "Matched two-piece silhouettes",
  shirts: "Relaxed cotton & cambric tops",
  trousers: "Straight, wide & tapered cuts",
};

const CATEGORY_DISPLAY_NAMES: Record<string, string> = {
  kurtas: "Kurtas",
  sets: "Matching Sets",
  shirts: "Shirts",
  trousers: "Trousers",
};

function selectHeroProduct(products: CatalogProduct[]): CatalogProduct | null {
  const noor = products.find(
    (p) => p.slug === "noor-cotton-kurta" && p.totalStock > 0,
  );
  if (noor) return noor;
  const featuredInStock = products.find(
    (p) => p.isFeatured && p.totalStock > 0,
  );
  if (featuredInStock) return featuredInStock;
  return products.find((p) => p.totalStock > 0) ?? null;
}

export default async function HomePage() {
  const [settings, rules, catalogResult] = await Promise.all([
    fetchStoreSettings(),
    fetchPublicStoreRules(),
    Promise.all([fetchAllPublishedProducts(), fetchCategories()])
      .then(([products, categories]) => ({ products, categories, ok: true }))
      .catch(() => ({
        products: [] as CatalogProduct[],
        categories: [] as {
          id: string;
          slug: string;
          name: string;
          sortOrder: number;
        }[],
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

  const countByCategory = new Map<string, number>();
  const fallbackCategoryCover = new Map<string, CatalogProduct>();
  for (const p of products) {
    countByCategory.set(
      p.category.slug,
      (countByCategory.get(p.category.slug) ?? 0) + 1,
    );
    if (!fallbackCategoryCover.has(p.category.slug)) {
      fallbackCategoryCover.set(p.category.slug, p);
    }
  }

  const heroAsset = DEMO_CAMPAIGN_CONCEPT_ASSETS["hero-summer-loom"];
  const editorialAsset = DEMO_CAMPAIGN_CONCEPT_ASSETS["editorial-summer-loom"];

  return (
    <div>
      {/* 1. Full-Width Editorial Hero Banner (Single responsive DOM: photo first on mobile, full-bleed on desktop) */}
      <section
        aria-labelledby="collection-story-heading"
        className="relative overflow-hidden border-b border-hairline/70 bg-ivory md:bg-cream"
      >
        <div className="relative md:flex md:min-h-[520px] md:items-center lg:min-h-[600px] xl:min-h-[660px]">
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-cream sm:aspect-[16/10] md:absolute md:inset-0 md:aspect-auto md:h-full">
            <SafeProductImage
              src={heroAsset.path}
              alt={heroAsset.alt}
              fill
              priority
              sizes="100vw"
              style={{ objectPosition: heroAsset.objectPosition }}
              className="object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-ivory/82 via-ivory/35 to-transparent md:block lg:from-ivory/72 lg:via-ivory/20 lg:to-transparent"
            />
          </div>

          <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 md:py-16 lg:px-8">
            <div className="max-w-lg animate-fade-up">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-plum sm:text-xs">
                Lahore Ready-to-Wear · Summer Edit
              </p>
              <h1
                id="collection-story-heading"
                className="mt-2.5 font-serif text-4xl font-semibold leading-[1.03] tracking-tight text-ink sm:text-5xl lg:text-6xl xl:text-[68px]"
              >
                {settings.hero_title || "The Summer Collection"}
              </h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-ink/80 sm:mt-4 sm:text-base lg:text-lg">
                {settings.hero_body ||
                  "Effortless silhouettes. Timeless elegance."}
              </p>

              <div className="mt-5 flex flex-col gap-2.5 sm:mt-7 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
                <Link
                  href="/shop"
                  className="inline-flex min-h-11 items-center justify-center rounded-sm bg-plum px-7 text-xs font-semibold uppercase tracking-[0.16em] text-ivory transition-colors hover:bg-plum-hover sm:min-h-12"
                >
                  Shop the Collection
                </Link>
                <Link
                  href={
                    heroProduct
                      ? `/products/${heroProduct.slug}`
                      : "/shop?sort=newest"
                  }
                  data-testid="hero-product-card"
                  className="inline-flex min-h-11 items-center justify-center rounded-sm border border-ink/30 bg-ivory/80 px-6 text-xs font-semibold uppercase tracking-[0.14em] text-ink backdrop-blur-xs transition-colors hover:border-plum hover:bg-ivory hover:text-plum sm:min-h-12"
                >
                  {heroProduct
                    ? `Shop ${heroProduct.name}`
                    : "Explore New Arrivals"}
                </Link>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-ink/75 sm:mt-6">
                <span data-testid="hero-delivery-summary" className="font-medium">
                  {rules.deliverySummary}
                </span>
                {heroProduct ? (
                  <>
                    <span aria-hidden="true" className="text-gold">
                      ·
                    </span>
                    <Link
                      href={`/products/${heroProduct.slug}`}
                      data-testid="hero-product-price"
                      className="underline decoration-ink/30 underline-offset-4 transition-colors hover:text-plum"
                    >
                      {heroProduct.name} ({formatPkr(heroProduct.minPricePkr)})
                    </Link>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Shop by Category — Four Editorial Photographic Tiles */}
      {categories.length > 0 ? (
        <section
          aria-labelledby="categories-heading"
          className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 sm:pt-20 lg:px-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
                Browse the Wardrobe
              </p>
              <h2
                id="categories-heading"
                className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
              >
                Shop by Category
              </h2>
            </div>
            <Link
              href="/shop"
              className="text-xs font-semibold uppercase tracking-[0.14em] text-plum underline decoration-plum/30 underline-offset-4 transition-colors hover:decoration-plum"
            >
              View All ({products.length})
            </Link>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
            {categories.map((cat) => {
              const campaignImg = CATEGORY_CAMPAIGN_BY_SLUG[cat.slug];
              const fallbackProd = fallbackCategoryCover.get(cat.slug);
              const imgSrc =
                campaignImg?.path ?? fallbackProd?.coverImage.path ?? null;
              const imgAlt =
                campaignImg?.alt ??
                `${cat.name} collection — ${fallbackProd?.name ?? "Loom & Petal"}`;
              const displayName = CATEGORY_DISPLAY_NAMES[cat.slug] ?? cat.name;
              const count = countByCategory.get(cat.slug) ?? 0;

              return (
                <Link
                  key={cat.id}
                  href={`/collections/${cat.slug}`}
                  className="group relative block overflow-hidden bg-cream"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-cream">
                    {imgSrc ? (
                      <SafeProductImage
                        src={imgSrc}
                        alt={imgAlt}
                        fill
                        sizes="(max-width: 640px) 50vw, 25vw"
                        style={
                          campaignImg
                            ? { objectPosition: campaignImg.objectPosition }
                            : undefined
                        }
                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                      />
                    ) : null}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-ink/75 via-ink/25 to-transparent"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-3.5 text-ivory sm:p-5">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-serif text-xl font-semibold tracking-wide sm:text-2xl">
                          {displayName}
                        </h3>
                        <span className="font-mono text-[11px] text-ivory/80">
                          {count}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs text-ivory/85">
                        {CATEGORY_NOTES[cat.slug] ??
                          `Explore ${cat.name.toLowerCase()}`}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* 3. Featured Collection (4 Manually Curated Styles with Studio Concept Imagery) */}
      {featured.length > 0 ? (
        <section
          aria-labelledby="featured-heading"
          data-testid="featured-section"
          className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
                Curated Edit
              </p>
              <h2
                id="featured-heading"
                className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
              >
                Featured Collection
              </h2>
            </div>
            <Link
              href="/shop"
              className="text-xs font-semibold uppercase tracking-[0.14em] text-plum underline decoration-plum/30 underline-offset-4 transition-colors hover:decoration-plum"
            >
              Shop All
            </Link>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ) : null}

      {/* 4. Editorial Collection Feature Banner */}
      <section
        aria-labelledby="editorial-feature-heading"
        className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8"
      >
        <div className="overflow-hidden border border-hairline/70 bg-cream">
          <div className="relative aspect-[16/9] w-full overflow-hidden sm:aspect-[21/10] lg:aspect-[1881/836]">
            <SafeProductImage
              src={editorialAsset.path}
              alt={editorialAsset.alt}
              fill
              sizes="(max-width: 1280px) 100vw, 1280px"
              style={{ objectPosition: editorialAsset.objectPosition }}
              className="object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden bg-gradient-to-t from-ink/82 via-ink/35 to-transparent md:block"
            />
            <div className="absolute inset-x-0 bottom-0 hidden items-end justify-between gap-6 p-8 text-ivory md:flex lg:p-12">
              <div className="max-w-xl">
                <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-blush">
                  Verandah Edit · Cotton, Lawn &amp; Linen
                </p>
                <h2
                  id="editorial-feature-heading"
                  className="mt-2 font-serif text-4xl font-semibold leading-tight lg:text-5xl"
                >
                  Designed for Everyday Elegance
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-ivory/90 lg:text-base">
                  Relaxed two-piece sets and airy button shirts cut for long,
                  warm days—tailored with clean necklines, deep pockets, and
                  unhurried movement.
                </p>
              </div>
              <Link
                href="/collections/sets"
                className="inline-flex h-12 shrink-0 items-center justify-center rounded-sm bg-ivory px-7 text-xs font-semibold uppercase tracking-[0.16em] text-plum transition-colors hover:bg-blush"
              >
                Explore Two-Piece Sets
              </Link>
            </div>
          </div>

          {/* Mobile editorial caption below image so both models stay unobstructed */}
          <div className="p-5 md:hidden">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-plum">
              Verandah Edit
            </p>
            <h2 className="mt-1.5 font-serif text-3xl font-semibold text-ink">
              Designed for Everyday Elegance
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Relaxed two-piece sets and airy button shirts cut for warm days,
              tailored with clean necklines and breathable natural weaves.
            </p>
            <Link
              href="/collections/sets"
              className="mt-4 inline-flex h-11 items-center justify-center rounded-sm bg-plum px-6 text-xs font-semibold uppercase tracking-[0.14em] text-ivory transition-colors hover:bg-plum-hover"
            >
              Explore Two-Piece Sets
            </Link>
          </div>
        </div>
      </section>

      {/* 5. New Arrivals */}
      {newArrivals.length > 0 ? (
        <section
          aria-labelledby="arrivals-heading"
          className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
                Latest Additions
              </p>
              <h2
                id="arrivals-heading"
                className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
              >
                New Arrivals
              </h2>
            </div>
            <Link
              href="/shop?sort=newest"
              className="text-xs font-semibold uppercase tracking-[0.14em] text-plum underline decoration-plum/30 underline-offset-4 transition-colors hover:decoration-plum"
            >
              View All
            </Link>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ) : null}

      {/* 6. The Loom & Petal Story */}
      <section
        aria-labelledby="brand-story-heading"
        className="mt-16 border-y border-hairline/80 bg-cream/70 sm:mt-24"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-plum">
              The Loom &amp; Petal Story
            </p>
            <h2
              id="brand-story-heading"
              className="mt-2 font-serif text-3xl font-semibold leading-tight text-ink sm:text-4xl"
            >
              Quiet tailoring rooted in breathable Pakistani weaves.
            </h2>
          </div>
          <div className="space-y-4 text-sm leading-relaxed text-muted sm:text-base lg:col-span-7">
            <p>
              Conceived as a contemporary Lahore ready-to-wear studio, Loom &amp;
              Petal pairs honest warm-weather textiles—soft cotton, airy lawn,
              crisp cambric, and relaxed linen—with understated modest cuts built
              for everyday movement.
            </p>
            <p>
              Every piece focuses on wearable proportions: band collars, side
              slits, deep pockets, and coordinated palettes in indigo, sand,
              rose, sage, olive, and oat that mix effortlessly across the season.
            </p>
            <div className="pt-1">
              <Link
                href="/about"
                className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-plum underline decoration-plum/30 underline-offset-4 transition-colors hover:decoration-plum"
              >
                Read Our Story
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Shopping Information Strip (Verified Policies Only) */}
      <section
        aria-label="Shopping information"
        className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
      >
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-cream text-plum">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="6" width="20" height="12" rx="2" />
                <circle cx="12" cy="12" r="2.5" />
              </svg>
            </div>
            <div>
              <h3 className="font-serif text-lg font-semibold text-ink">
                Cash on Delivery
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Guest checkout without an account across{" "}
                {rules.supportedCities.length > 0
                  ? rules.supportedCities.join(", ")
                  : "supported cities"}
                .
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-cream text-plum">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M10 17h4V5H2v12h3" />
                <path d="M14 8h4l4 4v5h-3" />
                <circle cx="7.5" cy="17.5" r="2" />
                <circle cx="17.5" cy="17.5" r="2" />
              </svg>
            </div>
            <div>
              <h3 className="font-serif text-lg font-semibold text-ink">
                Delivery Information
              </h3>
              <p
                data-testid="home-promo-summary"
                className="mt-1 text-xs leading-relaxed text-muted"
              >
                {rules.deliverySummary}.{" "}
                {rules.activePromo ? (
                  <>
                    Code{" "}
                    <code className="rounded bg-cream px-1 py-0.5 font-mono text-[11px] text-plum">
                      {rules.activePromo.code}
                    </code>{" "}
                    takes {rules.activePromo.percentage}% off.{" "}
                  </>
                ) : null}
                <Link
                  href="/shipping"
                  className="font-medium text-plum underline underline-offset-2"
                >
                  Details
                </Link>
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-cream text-plum">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </div>
            <div>
              <h3 className="font-serif text-lg font-semibold text-ink">
                Easy Returns
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Straightforward 7-day returns on unworn pieces in demo order
                workflows.{" "}
                <Link
                  href="/returns"
                  className="font-medium text-plum underline underline-offset-2"
                >
                  Return policy
                </Link>
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-cream text-plum">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 7h18v10H3z" />
                <path d="M7 7v4M11 7v2M15 7v4M19 7v2" />
              </svg>
            </div>
            <div>
              <h3 className="font-serif text-lg font-semibold text-ink">
                Size Guide
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Garment measurements in centimetres available on every style
                page.{" "}
                <Link
                  href="/help"
                  className="font-medium text-plum underline underline-offset-2"
                >
                  Fit help
                </Link>
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

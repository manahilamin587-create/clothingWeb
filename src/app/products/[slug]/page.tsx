import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  fetchAllPublishedProducts,
  fetchPublishedProductBySlug,
} from "@/lib/catalog";
import { fetchPublicStoreRules } from "@/lib/store-rules";
import { getSiteOrigin } from "@/lib/site-url";
import { ProductCard } from "@/components/product-card";
import { ProductDetailClient } from "@/components/product-detail-client";
import { RecentlyViewed } from "@/components/recently-viewed";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ color?: string; size?: string }>;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  let product = null;
  try {
    product = await fetchPublishedProductBySlug(slug);
  } catch {
    return {
      title: "Style Temporarily Unavailable",
      description: "Loom & Petal product details are temporarily unavailable.",
    };
  }
  if (!product) {
    return { title: "Style Not Found" };
  }
  const primaryImage =
    product.images[0]?.path ?? "/images/products/fallback.svg";
  const description = `${product.name} in ${product.fabric}. ${product.description}`;
  return {
    title: product.name,
    description,
    alternates: {
      canonical: `/products/${product.slug}`,
    },
    openGraph: {
      title: `${product.name} | Loom & Petal`,
      description,
      url: `/products/${product.slug}`,
      images: [
        {
          url: primaryImage,
          width: product.images[0]?.width ?? 1122,
          height: product.images[0]?.height ?? 1402,
          alt: product.images[0]?.alt ?? product.name,
        },
      ],
    },
  };
}

export default async function ProductDetailPage({
  params,
  searchParams,
}: ProductPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const product = await fetchPublishedProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const [allPublished, storeRules] = await Promise.all([
    fetchAllPublishedProducts(),
    fetchPublicStoreRules(),
  ]);
  const related = allPublished
    .filter(
      (p) =>
        p.id !== product.id && p.category.slug === product.category.slug,
    )
    .slice(0, 4);

  const siteUrl = getSiteOrigin();
  const primaryImgPath =
    product.images[0]?.path ?? "/images/products/fallback.svg";
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    sku: product.variants[0]?.sku ?? product.slug,
    material: product.fabric,
    category: product.category.name,
    image: [`${siteUrl}${primaryImgPath}`],
    brand: {
      "@type": "Brand",
      name: "Loom & Petal",
    },
    offers: {
      "@type": "Offer",
      url: `${siteUrl}/products/${product.slug}`,
      priceCurrency: "PKR",
      price: product.minPricePkr,
      availability:
        product.totalStock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <nav aria-label="Breadcrumb" className="mb-6 text-xs text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-plum hover:underline">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href="/shop" className="hover:text-plum hover:underline">
              Shop
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link
              href={`/collections/${product.category.slug}`}
              className="hover:text-plum hover:underline"
            >
              {product.category.name}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-medium text-ink">
            {product.name}
          </li>
        </ol>
      </nav>

      <ProductDetailClient
        product={product}
        initialColor={typeof query.color === "string" ? query.color : undefined}
        initialSize={typeof query.size === "string" ? query.size : undefined}
        deliverySummary={storeRules.deliverySummary}
        supportedCities={storeRules.supportedCities}
      />

      {related.length > 0 ? (
        <section
          aria-labelledby="related-heading"
          className="mt-14 border-t border-hairline pt-10 sm:mt-20"
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                More in {product.category.name}
              </p>
              <h2
                id="related-heading"
                className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl"
              >
                You may also like
              </h2>
            </div>
            <Link
              href={`/collections/${product.category.slug}`}
              className="text-sm font-semibold text-plum hover:underline"
            >
              View all →
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}

      <RecentlyViewed
        currentSlug={product.slug}
        publishedProducts={allPublished}
      />
    </div>
  );
}

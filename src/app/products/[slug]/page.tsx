import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  fetchAllPublishedProducts,
  fetchPublishedProductBySlug,
} from "@/lib/catalog";
import { ProductCard } from "@/components/product-card";
import { ProductDetailClient } from "@/components/product-detail-client";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ color?: string; size?: string }>;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await fetchPublishedProductBySlug(slug);
  if (!product) {
    return { title: "Style Not Found" };
  }
  return {
    title: product.name,
    description: `${product.name} in ${product.fabric}. ${product.description}`,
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

  const allPublished = await fetchAllPublishedProducts();
  const related = allPublished
    .filter(
      (p) =>
        p.id !== product.id && p.category.slug === product.category.slug,
    )
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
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
          <div className="mt-5 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

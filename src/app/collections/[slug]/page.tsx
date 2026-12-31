import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchCategories } from "@/lib/catalog";
import { CatalogPageView } from "@/components/catalog-page-view";

interface CollectionPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const COLLECTION_DESCRIPTIONS: Record<string, string> = {
  kurtas:
    "Everyday kurtas in breathable cotton, lawn, cambric, and linen with clean collars and side slits.",
  sets: "Coordinated two-piece tunics and relaxed trousers designed for effortless warm-weather dressing.",
  shirts:
    "Boxy camp shirts, wrap ties, and striped button-downs tailored for layering or solo wear.",
  trousers:
    "Straight, wide, tapered, and drawstring lounge trousers in natural woven fabrics.",
};

export async function generateMetadata({
  params,
}: CollectionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const label = slug.charAt(0).toUpperCase() + slug.slice(1);
  return {
    title: `${label} Collection`,
    description:
      COLLECTION_DESCRIPTIONS[slug.toLowerCase()] ??
      `Shop ${label} from Loom & Petal.`,
  };
}

export default async function CollectionPage({
  params,
  searchParams,
}: CollectionPageProps) {
  const { slug } = await params;
  const categories = await fetchCategories();
  const matched = categories.find(
    (c) => c.slug.toLowerCase() === slug.toLowerCase(),
  );

  if (!matched) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <CatalogPageView
        title={matched.name}
        description={
          COLLECTION_DESCRIPTIONS[matched.slug] ??
          `Browse published ${matched.name.toLowerCase()} from Loom & Petal.`
        }
        basePath={`/collections/${matched.slug}`}
        lockedCategorySlug={matched.slug}
        searchParams={searchParams}
      />
    </div>
  );
}

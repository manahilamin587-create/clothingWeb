import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogPageView } from "@/components/catalog-page-view";
import ShopLoading from "@/app/shop/loading";

export const metadata: Metadata = {
  title: "Shop",
  description:
    "Browse the Loom & Petal ready-to-wear collection in cotton, lawn, cambric, and linen.",
};

interface ShopPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function ShopPage({ searchParams }: ShopPageProps) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <Suspense fallback={<ShopLoading />}>
        <CatalogPageView
          title="Shop All"
          description="Ready-to-wear kurtas, sets, shirts, and trousers with individual color and size availability. All prices in PKR."
          basePath="/shop"
          searchParams={searchParams}
        />
      </Suspense>
    </div>
  );
}

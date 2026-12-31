import type { Metadata } from "next";
import { Suspense } from "react";
import { fetchAllPublishedProducts } from "@/lib/catalog";
import { WishlistPageClient } from "@/components/wishlist-page-client";

export const metadata: Metadata = {
  title: "Favorites",
  description: "View your saved Loom & Petal styles.",
};

async function WishlistContent() {
  const products = await fetchAllPublishedProducts();
  return <WishlistPageClient publishedProducts={products} />;
}

export default function WishlistPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-cream" />}>
        <WishlistContent />
      </Suspense>
    </div>
  );
}

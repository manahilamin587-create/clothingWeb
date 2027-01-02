"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { FavoriteButton } from "@/components/favorite-button";
import { ProductCard } from "@/components/product-card";
import { useStore } from "@/components/store-provider";
import type { CatalogProduct } from "@/lib/catalog";

const emptySubscribe = () => () => {};

interface WishlistPageClientProps {
  publishedProducts: CatalogProduct[];
}

export function WishlistPageClient({
  publishedProducts,
}: WishlistPageClientProps) {
  const { wishlistIds, isSignedIn } = useStore();
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const savedSet = new Set(hydrated ? wishlistIds : []);
  const savedProducts = publishedProducts.filter((p) => savedSet.has(p.id));
  const displaySignedIn = hydrated && isSignedIn;

  return (
    <div className="space-y-6">
      <div className="border-b border-hairline pb-4">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
          {displaySignedIn ? "Synced Account Wishlist" : "Saved on This Device"}
        </p>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-serif text-3xl font-semibold text-plum sm:text-4xl">
            Favorites ({savedProducts.length})
          </h1>
          {!displaySignedIn ? (
            <Link
              href="/auth/sign-in?next=/wishlist"
              className="text-xs font-semibold text-plum underline underline-offset-4"
            >
              Sign in to sync across devices
            </Link>
          ) : null}
        </div>
      </div>

      {savedProducts.length === 0 ? (
        <section className="rounded-2xl border border-hairline bg-cream px-6 py-14 text-center">
          <h2 className="font-serif text-2xl font-semibold text-ink">
            No saved styles yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Tap the heart icon on any kurta, set, shirt, or trouser to keep
            track of styles you want to compare later.
          </p>
          <Link
            href="/shop"
            className="mt-6 inline-flex h-11 items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory hover:bg-plum-hover"
          >
            Browse collection →
          </Link>
        </section>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {savedProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              wishlistSlot={
                <FavoriteButton
                  productId={product.id}
                  productName={product.name}
                />
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

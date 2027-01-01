"use client";

import { useEffect, useState } from "react";
import { ProductCard } from "@/components/product-card";
import type { CatalogProduct } from "@/lib/catalog";

const RECENTLY_VIEWED_KEY = "loom_recently_viewed_v1";
const MAX_STORED = 8;

interface RecentlyViewedProps {
  currentSlug: string;
  publishedProducts: CatalogProduct[];
}

export function RecentlyViewed({
  currentSlug,
  publishedProducts,
}: RecentlyViewedProps) {
  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
      const parsed: string[] = raw ? JSON.parse(raw) : [];
      const valid = Array.isArray(parsed)
        ? parsed.filter((s): s is string => typeof s === "string")
        : [];
      const others = valid.filter((slug) => slug !== currentSlug);
      queueMicrotask(() => {
        setRecentSlugs(others.slice(0, 4));
      });
      const updated = [currentSlug, ...others].slice(0, MAX_STORED);
      window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  }, [currentSlug]);

  const bySlug = new Map(publishedProducts.map((p) => [p.slug, p]));
  const items = recentSlugs
    .map((slug) => bySlug.get(slug))
    .filter((p): p is CatalogProduct => Boolean(p))
    .slice(0, 4);

  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby="recently-viewed-heading"
      className="mt-14 border-t border-hairline pt-10 sm:mt-20"
    >
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
          Your History
        </p>
        <h2
          id="recently-viewed-heading"
          className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl"
        >
          Recently Viewed
        </h2>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
        {items.map((item) => (
          <ProductCard key={item.id} product={item} />
        ))}
      </div>
    </section>
  );
}

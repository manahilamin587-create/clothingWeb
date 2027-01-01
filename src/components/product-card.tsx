"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { CatalogProduct } from "@/lib/catalog";
import { formatPkr } from "@/lib/pricing";
import { FavoriteButton } from "@/components/favorite-button";
import { QuickViewModal } from "@/components/quick-view-modal";
import { SafeProductImage } from "@/components/safe-product-image";

export const COLOR_DOT_HEX: Record<string, string> = {
  Indigo: "#263B59",
  Sand: "#D6C4AB",
  Rose: "#C68F96",
  Sage: "#7E937B",
  Oat: "#E5DACB",
  Ink: "#232127",
  Olive: "#596342",
  Rust: "#9A4730",
};

interface ProductCardProps {
  product: CatalogProduct;
  preferredColor?: string;
  priority?: boolean;
  wishlistSlot?: React.ReactNode;
}

function matchProductColor(
  colors: string[],
  preferredColor?: string,
): string {
  if (preferredColor) {
    const matched = colors.find(
      (c) => c.toLowerCase() === preferredColor.trim().toLowerCase(),
    );
    if (matched) return matched;
  }
  return colors[0] ?? "";
}

export function ProductCard({
  product,
  preferredColor,
  priority = false,
  wishlistSlot,
}: ProductCardProps) {
  const initialColor = matchProductColor(product.colors, preferredColor);
  const [activeColor, setActiveColor] = useState(initialColor);
  const [prevInitialColor, setPrevInitialColor] = useState(initialColor);
  const [quickViewOpen, setQuickViewOpen] = useState(false);

  // Keep active colour synchronized whenever URL/filter colour changes (no stale state on filter change or Back)
  if (initialColor !== prevInitialColor) {
    setPrevInitialColor(initialColor);
    setActiveColor(initialColor);
  }

  const isSoldOut = product.totalStock === 0;
  const priceLabel =
    product.minPricePkr === product.maxPricePkr
      ? formatPkr(product.minPricePkr)
      : `From ${formatPkr(product.minPricePkr)}`;

  const { primaryImg, secondaryImg } = useMemo(() => {
    const colorImgs = product.images
      .filter((img) => img.color === activeColor)
      .sort((a, b) => a.sortPosition - b.sortPosition);

    const primary = colorImgs[0] ?? product.coverImage;
    const secondary = colorImgs[1] ?? null;

    return {
      primaryImg: {
        path: primary.path,
        alt: primary.alt,
      },
      secondaryImg:
        secondary && secondary.path !== primary.path
          ? { path: secondary.path, alt: secondary.alt }
          : null,
    };
  }, [activeColor, product.images, product.coverImage]);

  const includeColorParam =
    Boolean(activeColor) &&
    (activeColor !== product.colors[0] || Boolean(preferredColor));
  const productHref = includeColorParam
    ? `/products/${product.slug}?color=${encodeURIComponent(activeColor)}`
    : `/products/${product.slug}`;

  return (
    <>
      <article
        data-testid="product-card"
        data-active-color={activeColor}
        className="group relative flex flex-col"
      >
        {/* Frameless 4:5 editorial image canvas */}
        <div className="group/media relative aspect-[4/5] w-full overflow-hidden bg-cream">
          <Link href={productHref} className="block h-full w-full">
            <SafeProductImage
              src={primaryImg.path}
              alt={primaryImg.alt}
              fill
              priority={priority}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className="object-cover transition-transform duration-700 ease-out group-hover/media:scale-[1.03]"
            />
            {secondaryImg ? (
              <SafeProductImage
                src={secondaryImg.path}
                alt={secondaryImg.alt}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="object-cover opacity-0 transition-opacity duration-500 ease-out group-hover/media:opacity-100"
              />
            ) : null}
          </Link>

          {/* Subtle Editorial Status Tag */}
          {isSoldOut ? (
            <span className="pointer-events-none absolute top-2.5 left-2.5 bg-ink/85 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ivory">
              Sold Out
            </span>
          ) : null}

          {/* Wishlist control */}
          <div className="absolute top-2.5 right-2.5 z-10">
            {wishlistSlot ?? (
              <FavoriteButton
                productId={product.id}
                productName={product.name}
              />
            )}
          </div>

          {/* Quick View bar (visible on hover/focus on desktop) */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden p-2.5 opacity-0 transition-opacity duration-200 group-hover/media:pointer-events-auto group-hover/media:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 sm:block">
            <button
              type="button"
              onClick={() => setQuickViewOpen(true)}
              className="h-9 w-full bg-ivory/95 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink backdrop-blur-xs transition-colors hover:bg-plum hover:text-ivory"
            >
              {isSoldOut ? "Quick View" : "Quick View / Add"}
            </button>
          </div>
        </div>

        {/* Clean Editorial Metadata */}
        <div className="flex flex-1 flex-col pt-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                {product.fabric}
              </p>
              <h2 className="mt-0.5 font-serif text-lg font-semibold leading-snug text-ink sm:text-[19px]">
                <Link
                  href={productHref}
                  className="transition-colors hover:text-plum"
                >
                  {product.name}
                </Link>
              </h2>
            </div>
            <p className="shrink-0 pt-3.5 text-sm font-semibold text-ink">
              {priceLabel}
            </p>
          </div>

          {/* Interactive Colour Swatches (44px touch target on mobile, compact elegant dots) */}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-1 pt-2">
            <div
              className="flex flex-wrap items-center gap-0.5 sm:gap-1.5"
              role="group"
              aria-label={`Available colors for ${product.name}`}
            >
              {product.colors.map((color) => {
                const isSelected = color === activeColor;
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setActiveColor(color)}
                    title={color}
                    aria-label={`Preview ${product.name} in ${color}`}
                    aria-pressed={isSelected}
                    className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full transition-colors sm:min-h-8 sm:min-w-0 sm:px-2 sm:py-1 ${
                      isSelected
                        ? "sm:border sm:border-plum sm:bg-blush/50 text-ink"
                        : "sm:border sm:border-transparent text-muted hover:text-ink sm:hover:border-hairline"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-block h-4 w-4 rounded-full border transition-transform sm:h-3 sm:w-3 ${
                        isSelected
                          ? "border-plum ring-2 ring-plum/70 ring-offset-2 ring-offset-ivory sm:ring-0 sm:ring-offset-0"
                          : "border-ink/30"
                      }`}
                      style={{
                        backgroundColor: COLOR_DOT_HEX[color] ?? "#4A1D33",
                      }}
                    />
                    <span className="sr-only sm:not-sr-only sm:text-[11px]">
                      {color}
                    </span>
                  </button>
                );
              })}
            </div>

            {isSoldOut ? (
              <span className="font-mono text-[10px] uppercase tracking-wider text-alert">
                Sold out
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setQuickViewOpen(true)}
                className="inline-flex min-h-11 items-center px-1 font-mono text-[10px] uppercase tracking-wider text-plum underline underline-offset-2 sm:hidden"
              >
                Quick add
              </button>
            )}
          </div>
        </div>
      </article>

      <QuickViewModal
        product={product}
        initialColor={activeColor}
        open={quickViewOpen}
        onClose={() => setQuickViewOpen(false)}
      />
    </>
  );
}

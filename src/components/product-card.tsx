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
  priority?: boolean;
  wishlistSlot?: React.ReactNode;
}

export function ProductCard({
  product,
  priority = false,
  wishlistSlot,
}: ProductCardProps) {
  const [activeColor, setActiveColor] = useState(product.colors[0] ?? "");
  const [quickViewOpen, setQuickViewOpen] = useState(false);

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

  const productHref =
    activeColor && activeColor !== product.colors[0]
      ? `/products/${product.slug}?color=${encodeURIComponent(activeColor)}`
      : `/products/${product.slug}`;

  return (
    <>
      <article
        data-testid="product-card"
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

          {/* Interactive Color Swatches + Availability */}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2.5">
            <div
              className="flex flex-wrap items-center gap-1.5"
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
                    className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] transition-colors ${
                      isSelected
                        ? "border-plum bg-blush/50 text-ink"
                        : "border-transparent text-muted hover:border-hairline hover:text-ink"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="inline-block h-2.5 w-2.5 rounded-full border border-ink/25"
                      style={{
                        backgroundColor: COLOR_DOT_HEX[color] ?? "#4A1D33",
                      }}
                    />
                    <span className="hidden sm:inline">{color}</span>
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
                className="font-mono text-[10px] uppercase tracking-wider text-plum underline underline-offset-2 sm:hidden"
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

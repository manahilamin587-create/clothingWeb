"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { FavoriteButton } from "@/components/favorite-button";
import { COLOR_DOT_HEX } from "@/components/product-card";
import { SafeProductImage } from "@/components/safe-product-image";
import { SizeGuideModal } from "@/components/size-guide-modal";
import { useStore } from "@/components/store-provider";
import type { CatalogProduct, CatalogVariant } from "@/lib/catalog";
import { formatPkr } from "@/lib/pricing";

interface ProductDetailClientProps {
  product: CatalogProduct;
  initialColor?: string;
  initialSize?: string;
  deliverySummary?: string;
  supportedCities?: string[];
}

export function ProductDetailClient({
  product,
  initialColor,
  initialSize,
  deliverySummary = "Delivery calculated at checkout",
  supportedCities = [],
}: ProductDetailClientProps) {
  const router = useRouter();
  const { addToBag } = useStore();

  const defaultColor = useMemo(() => {
    if (
      initialColor &&
      product.colors.some((c) => c.toLowerCase() === initialColor.toLowerCase())
    ) {
      return (
        product.colors.find(
          (c) => c.toLowerCase() === initialColor.toLowerCase(),
        ) ?? product.colors[0]
      );
    }
    return product.colors[0] ?? "";
  }, [initialColor, product.colors]);

  const [selectedColor, setSelectedColor] = useState(defaultColor);

  const initialValidSize = useMemo(() => {
    if (!initialSize) return "";
    const match = product.variants.find(
      (v) =>
        v.color === defaultColor &&
        v.size.toUpperCase() === initialSize.toUpperCase() &&
        v.stock > 0,
    );
    return match ? match.size : "";
  }, [defaultColor, initialSize, product.variants]);

  const [selectedSize, setSelectedSize] = useState(initialValidSize);
  const [qty, setQty] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [adding, setAdding] = useState(false);

  const zoomTriggerRef = useRef<HTMLButtonElement>(null);
  const zoomCloseRef = useRef<HTMLButtonElement>(null);

  const colorVariants = useMemo(
    () => product.variants.filter((v) => v.color === selectedColor),
    [product.variants, selectedColor],
  );

  const selectedVariant: CatalogVariant | null = useMemo(() => {
    if (!selectedColor || !selectedSize) return null;
    return (
      colorVariants.find((v) => v.size === selectedSize && v.stock > 0) ?? null
    );
  }, [colorVariants, selectedColor, selectedSize]);

  const colorImages = useMemo(() => {
    const matched = product.images
      .filter((img) => img.color === selectedColor)
      .sort((a, b) => a.sortPosition - b.sortPosition);
    if (matched.length > 0) return matched;
    return [
      {
        id: "fallback",
        color: selectedColor,
        imageKey: "fallback",
        path: product.coverImage.path,
        alt: `${product.name} in ${selectedColor}`,
        width: 800,
        height: 1000,
        sortPosition: 0,
        usageRights: "",
      },
    ];
  }, [product.images, product.coverImage.path, product.name, selectedColor]);

  const currentImage = colorImages[activeImageIdx] ?? colorImages[0];
  const displayPrice = selectedVariant?.pricePkr ?? colorVariants[0]?.pricePkr ?? product.minPricePkr;
  const maxQty = selectedVariant ? Math.min(99, selectedVariant.stock) : 1;

  // Escape closes zoom lightbox and returns focus
  useEffect(() => {
    if (!zoomOpen) return;
    zoomCloseRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setZoomOpen(false);
        requestAnimationFrame(() => zoomTriggerRef.current?.focus());
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [zoomOpen]);

  const syncUrlParams = (color: string, size: string) => {
    const params = new URLSearchParams();
    if (color) params.set("color", color);
    if (size) params.set("size", size);
    const qs = params.toString();
    router.replace(qs ? `/products/${product.slug}?${qs}` : `/products/${product.slug}`, {
      scroll: false,
    });
  };

  const handleColorSelect = (nextColor: string) => {
    setSelectedColor(nextColor);
    setActiveImageIdx(0);

    // Clear selected size if invalid or out-of-stock in the newly selected color (Task 2.6)
    const nextVariant = product.variants.find(
      (v) => v.color === nextColor && v.size === selectedSize && v.stock > 0,
    );
    const nextSize = nextVariant ? selectedSize : "";
    setSelectedSize(nextSize);
    setQty(1);
    syncUrlParams(nextColor, nextSize);
  };

  const handleSizeSelect = (variant: CatalogVariant) => {
    if (variant.stock <= 0) return;
    setSelectedSize(variant.size);
    setQty((prev) => Math.min(Math.max(1, prev), variant.stock));
    syncUrlParams(selectedColor, variant.size);
  };

  const handleAddToBag = async () => {
    if (!selectedVariant || selectedVariant.stock <= 0) return;
    setAdding(true);
    try {
      await addToBag(
        selectedVariant.id,
        Math.min(qty, selectedVariant.stock),
        `${product.name} (${selectedVariant.color} ${selectedVariant.size})`,
      );
    } finally {
      setAdding(false);
    }
  };

  const allSoldOut = product.totalStock === 0;

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
      {/* Left 7 columns: Color-specific gallery + zoom */}
      <div className="lg:col-span-7">
        <div className="grid gap-3 sm:grid-cols-[84px_1fr]">
          {/* Thumbnails */}
          <div className="order-2 flex gap-2.5 sm:order-1 sm:flex-col">
            {colorImages.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setActiveImageIdx(idx)}
                aria-label={`View image ${idx + 1}: ${img.alt}`}
                aria-current={idx === activeImageIdx ? "true" : undefined}
                className={`relative aspect-[4/5] w-20 overflow-hidden rounded-lg border-2 bg-cream transition-colors ${
                  idx === activeImageIdx
                    ? "border-plum"
                    : "border-hairline hover:border-plum/50"
                }`}
              >
                <SafeProductImage
                  src={img.path}
                  alt={img.alt}
                  width={160}
                  height={200}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>

          {/* Primary image frame with Zoom trigger */}
          <div className="order-1 relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-hairline bg-cream sm:order-2">
            <SafeProductImage
              src={currentImage.path}
              alt={currentImage.alt}
              priority
              sizes="(max-width: 1024px) 100vw, 55vw"
              className="h-full w-full object-cover"
            />
            {allSoldOut ? (
              <span className="absolute top-3 left-3 rounded bg-alert px-2.5 py-1 font-mono text-xs font-semibold uppercase tracking-wide text-ivory">
                Sold out
              </span>
            ) : null}
            <button
              ref={zoomTriggerRef}
              type="button"
              onClick={() => setZoomOpen(true)}
              aria-label="Zoom product image"
              className="absolute right-3 bottom-3 inline-flex h-10 items-center gap-1.5 rounded-md border border-hairline bg-ivory/95 px-3 text-xs font-semibold text-ink shadow-sm hover:border-plum hover:text-plum"
            >
              <span>Zoom</span>
            </button>
          </div>
        </div>
      </div>

      {/* Right 5 columns: Sticky buying panel */}
      <div className="lg:col-span-5">
        <div className="lg:sticky lg:top-24 space-y-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
              {product.category.name} · {product.fabric}
            </p>
            <h1 className="mt-1.5 font-serif text-3xl font-semibold text-ink sm:text-4xl">
              {product.name}
            </h1>
            <div className="mt-2.5 flex items-baseline gap-3">
              <p
                data-testid="pdp-price"
                className="text-2xl font-bold text-plum"
              >
                {formatPkr(displayPrice)}
              </p>
              <span className="text-xs text-muted">Demo price · Tax incl.</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {product.description}
            </p>
          </div>

          {/* Color selector with swatches + explicit color names */}
          <div>
            <p className="text-sm font-semibold text-ink">
              Color: <span className="font-normal text-muted">{selectedColor}</span>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2.5" role="radiogroup" aria-label="Select color">
              {product.colors.map((color) => {
                const active = color === selectedColor;
                return (
                  <button
                    key={color}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleColorSelect(color)}
                    className={`inline-flex h-11 items-center gap-2 rounded-md border px-3.5 text-sm font-medium transition-colors ${
                      active
                        ? "border-plum bg-blush text-plum"
                        : "border-hairline bg-cream text-ink hover:border-plum/60"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 rounded-full border border-ink/25"
                      style={{ backgroundColor: COLOR_DOT_HEX[color] ?? "#4A1D33" }}
                    />
                    <span>{color}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size selector + accessible Size Guide */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">Size</p>
              <SizeGuideModal categorySlug={product.category.slug} />
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Select size">
              {colorVariants.map((variant) => {
                const unavailable = variant.stock <= 0;
                const active = selectedSize === variant.size && !unavailable;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={unavailable}
                    data-testid={`size-btn-${variant.size}`}
                    onClick={() => handleSizeSelect(variant)}
                    className={`flex h-12 flex-col items-center justify-center rounded-md border text-sm font-semibold transition-colors ${
                      unavailable
                        ? "cursor-not-allowed border-dashed border-hairline bg-cream/60 text-muted line-through opacity-65"
                        : active
                          ? "border-plum bg-plum text-ivory"
                          : "border-hairline bg-white text-ink hover:border-plum"
                    }`}
                  >
                    <span>{variant.size}</span>
                    {unavailable ? (
                      <span className="text-[10px] font-normal no-underline">
                        Unavailable
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Live stock & selection summary in customer language (Task 5.8) */}
            <div className="mt-3 min-h-6 text-xs" aria-live="polite">
              {selectedVariant ? (
                <p
                  data-testid="variant-stock-feedback"
                  className={`font-medium ${
                    selectedVariant.stock <= 2 ? "text-alert" : "text-available"
                  }`}
                >
                  ●{" "}
                  {selectedVariant.stock <= 0
                    ? "Sold out"
                    : selectedVariant.stock <= 2
                      ? `Only ${selectedVariant.stock} left`
                      : "In stock"}{" "}
                  · {selectedVariant.color} / Size {selectedVariant.size}
                </p>
              ) : allSoldOut ? (
                <p
                  data-testid="variant-stock-feedback"
                  className="font-medium text-alert"
                >
                  Sold out across all sizes.
                </p>
              ) : (
                <p className="text-muted">
                  Choose an available size to see availability and add to bag.
                </p>
              )}
            </div>
          </div>

          {/* Quantity stepper + Add to bag + Favorite */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex h-12 items-center rounded-md border border-hairline bg-white">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={!selectedVariant || qty <= 1}
                onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                className="h-12 w-11 text-base font-semibold text-ink hover:bg-cream disabled:opacity-40"
              >
                −
              </button>
              <span
                data-testid="pdp-qty"
                className="min-w-10 text-center font-mono text-sm font-semibold text-ink"
              >
                {qty}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={!selectedVariant || qty >= maxQty}
                onClick={() => setQty((prev) => Math.min(maxQty, prev + 1))}
                className="h-12 w-11 text-base font-semibold text-ink hover:bg-cream disabled:opacity-40"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={!selectedVariant || adding}
              onClick={() => void handleAddToBag()}
              data-testid="add-to-bag-btn"
              className="inline-flex h-12 flex-1 items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory transition-colors hover:bg-plum-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {adding
                ? "Adding..."
                : selectedVariant
                  ? `Add to bag · ${formatPkr(selectedVariant.pricePkr * qty)}`
                  : allSoldOut
                    ? "Sold out"
                    : "Select a size"}
            </button>

            <FavoriteButton
              productId={product.id}
              productName={product.name}
              variant="pill"
            />
          </div>

          {/* Dynamic delivery & returns summary near Add to bag (Tasks 2.7 & 5.5) */}
          <div
            data-testid="pdp-delivery-summary"
            className="rounded-xl border border-hairline bg-blush/65 p-4 text-xs leading-relaxed text-ink"
          >
            <p className="font-semibold">
              {deliverySummary}
              {supportedCities.length > 0
                ? ` (${supportedCities.join(", ")})`
                : ""}
            </p>
            <p className="mt-1 text-muted">
              Cash on Delivery available without an account · Demo store, test
              orders only.{" "}
              <Link href="/returns" className="font-semibold text-plum underline">
                7-day demo returns
              </Link>
              .
            </p>
          </div>

          {/* Composition, Cut & Care details (Task 2.5) */}
          <dl className="divide-y divide-hairline border-t border-b border-hairline text-sm">
            <div className="py-3">
              <dt className="font-semibold text-ink">Fabric &amp; Composition</dt>
              <dd className="mt-1 text-muted">
                100% {product.fabric} · Breathable woven finish for everyday wear.
              </dd>
            </div>
            <div className="py-3">
              <dt className="font-semibold text-ink">Cut &amp; Silhouette</dt>
              <dd className="mt-1 text-muted">
                {product.cutNotes || product.description}
              </dd>
            </div>
            <div className="py-3">
              <dt className="font-semibold text-ink">Care Instructions</dt>
              <dd className="mt-1 text-muted">
                {product.careNotes ||
                  "Cold gentle wash with mild detergent. Dry in shade."}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Image Zoom Lightbox */}
      {zoomOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-ink/80"
            aria-hidden="true"
            onClick={() => {
              setZoomOpen(false);
              requestAnimationFrame(() => zoomTriggerRef.current?.focus());
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Zoomed view of ${currentImage.alt}`}
            className="relative z-10 max-h-[92vh] w-full max-w-2xl overflow-auto rounded-2xl bg-ivory p-3 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 px-1">
              <p className="text-xs font-medium text-muted">{currentImage.alt}</p>
              <button
                ref={zoomCloseRef}
                type="button"
                onClick={() => {
                  setZoomOpen(false);
                  requestAnimationFrame(() => zoomTriggerRef.current?.focus());
                }}
                aria-label="Close zoom view"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md text-ink hover:bg-cream"
              >
                ✕
              </button>
            </div>
            <div className="aspect-[4/5] w-full overflow-hidden rounded-xl bg-cream">
              <SafeProductImage
                src={currentImage.path}
                alt={currentImage.alt}
                width={1000}
                height={1250}
                className="h-full w-full object-contain"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

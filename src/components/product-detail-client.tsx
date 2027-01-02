"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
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
  const { addToBag, miniBagOpen } = useStore();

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
  const [prevDefaultColor, setPrevDefaultColor] = useState(defaultColor);
  const [prevInitialValidSize, setPrevInitialValidSize] = useState(initialValidSize);
  const [qty, setQty] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [primaryCtaInView, setPrimaryCtaInView] = useState(true);
  const [footerInView, setFooterInView] = useState(false);

  // Sync PDP colour & size when navigating between variants of the same product (e.g. from Mini Bag)
  if (defaultColor !== prevDefaultColor || initialValidSize !== prevInitialValidSize) {
    setPrevDefaultColor(defaultColor);
    setPrevInitialValidSize(initialValidSize);
    setSelectedColor(defaultColor);
    setSelectedSize(initialValidSize);
    setActiveImageIdx(0);
    setQty(1);
  }

  const zoomTriggerRef = useRef<HTMLButtonElement>(null);
  const zoomCloseRef = useRef<HTMLButtonElement>(null);
  const touchStartXRef = useRef<number | null>(null);
  const sizeSectionRef = useRef<HTMLDivElement>(null);
  const primaryAddBtnRef = useRef<HTMLButtonElement>(null);
  const addingLockRef = useRef<boolean>(false);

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
        width: product.coverImage.width ?? 1122,
        height: product.coverImage.height ?? 1402,
        sortPosition: 0,
        usageRights: "",
      },
    ];
  }, [product.images, product.coverImage, product.name, selectedColor]);

  const currentImage = colorImages[activeImageIdx] ?? colorImages[0];
  const displayPrice =
    selectedVariant?.pricePkr ?? colorVariants[0]?.pricePkr ?? product.minPricePkr;
  const maxQty = selectedVariant ? Math.min(99, selectedVariant.stock) : 1;

  // Keyboard support for zoom lightbox (Escape, ArrowLeft, ArrowRight)
  useEffect(() => {
    if (!zoomOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    zoomCloseRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setZoomOpen(false);
        requestAnimationFrame(() => zoomTriggerRef.current?.focus());
      } else if (e.key === "ArrowRight" && colorImages.length > 1) {
        setActiveImageIdx((prev) => (prev + 1) % colorImages.length);
      } else if (e.key === "ArrowLeft" && colorImages.length > 1) {
        setActiveImageIdx(
          (prev) => (prev - 1 + colorImages.length) % colorImages.length,
        );
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [zoomOpen, colorImages.length]);

  const syncUrlParams = (color: string, size: string) => {
    const params = new URLSearchParams();
    if (color) params.set("color", color);
    if (size) params.set("size", size);
    const qs = params.toString();
    router.replace(
      qs ? `/products/${product.slug}?${qs}` : `/products/${product.slug}`,
      { scroll: false },
    );
  };

  const handleColorSelect = (nextColor: string) => {
    setSelectedColor(nextColor);
    setActiveImageIdx(0);

    // Clear selected size if invalid or out-of-stock in the newly selected color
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

  // Observe primary Add to Bag button & footer so the sticky mobile bar only appears
  // when the primary button is out of the usable viewport and never covers footer links.
  useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
      return;
    }

    const headerHeight = Math.ceil(
      document.querySelector("header")?.getBoundingClientRect().height ?? 96,
    );

    const primaryEl = primaryAddBtnRef.current;
    let primaryObserver: IntersectionObserver | null = null;
    if (primaryEl) {
      primaryObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            setPrimaryCtaInView(entry.isIntersecting);
          }
        },
        {
          root: null,
          rootMargin: `-${headerHeight}px 0px 0px 0px`,
          threshold: 0.1,
        },
      );
      primaryObserver.observe(primaryEl);
    }

    const footerEl =
      document.getElementById("site-footer-sentinel") ??
      document.querySelector("footer");
    let footerObserver: IntersectionObserver | null = null;
    if (footerEl) {
      footerObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            setFooterInView(entry.isIntersecting);
          }
        },
        {
          root: null,
          threshold: 0.05,
        },
      );
      footerObserver.observe(footerEl);
    }

    return () => {
      primaryObserver?.disconnect();
      footerObserver?.disconnect();
    };
  }, []);

  const handleAddToBag = async () => {
    if (!selectedVariant || selectedVariant.stock <= 0 || addingLockRef.current) {
      return;
    }
    addingLockRef.current = true;
    setAdding(true);
    try {
      await addToBag(
        selectedVariant.id,
        Math.min(qty, selectedVariant.stock),
        `${product.name} (${selectedVariant.color} ${selectedVariant.size})`,
      );
    } finally {
      addingLockRef.current = false;
      setAdding(false);
    }
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current == null || colorImages.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 40) return;
    if (delta < 0) {
      setActiveImageIdx((prev) => (prev + 1) % colorImages.length);
    } else {
      setActiveImageIdx(
        (prev) => (prev - 1 + colorImages.length) % colorImages.length,
      );
    }
  };

  const allSoldOut = product.totalStock === 0;
  const stickyBarVisible =
    !primaryCtaInView && !footerInView && !zoomOpen && !miniBagOpen;

  return (
    <div className="pb-6 md:pb-0">
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Left 7 columns: High-Resolution Color-Specific Gallery + Swipe + Zoom */}
        <div className="lg:col-span-7">
          <div className="grid gap-3 sm:grid-cols-[88px_1fr]">
            {/* Thumbnails */}
            <div className="order-2 flex gap-2.5 sm:order-1 sm:flex-col">
              {colorImages.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  aria-label={`View image ${idx + 1}: ${img.alt}`}
                  aria-current={idx === activeImageIdx ? "true" : undefined}
                  className={`relative aspect-[4/5] w-20 overflow-hidden border bg-cream transition-all ${
                    idx === activeImageIdx
                      ? "border-plum ring-1 ring-plum"
                      : "border-hairline opacity-75 hover:border-plum/50 hover:opacity-100"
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

            {/* Primary 4:5 Image Frame with Swipe & Zoom Trigger */}
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="group relative order-1 aspect-[4/5] w-full overflow-hidden bg-cream sm:order-2"
            >
              <SafeProductImage
                src={currentImage.path}
                alt={currentImage.alt}
                fill
                priority
                quality={90}
                sizes="(max-width: 1024px) 100vw, 55vw"
                className="object-cover transition-transform duration-500 ease-out"
              />

              {allSoldOut ? (
                <span className="absolute top-3 left-3 bg-ink/85 px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ivory">
                  Sold Out
                </span>
              ) : null}

              {/* Prev / Next arrows for multi-view galleries */}
              {colorImages.length > 1 ? (
                <>
                  <button
                    type="button"
                    aria-label="Previous product view"
                    onClick={() =>
                      setActiveImageIdx(
                        (prev) =>
                          (prev - 1 + colorImages.length) % colorImages.length,
                      )
                    }
                    className="absolute top-1/2 left-3 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-hairline/80 bg-ivory/90 text-ink shadow-xs transition-opacity hover:border-plum hover:text-plum sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    aria-label="Next product view"
                    onClick={() =>
                      setActiveImageIdx(
                        (prev) => (prev + 1) % colorImages.length,
                      )
                    }
                    className="absolute top-1/2 right-3 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-hairline/80 bg-ivory/90 text-ink shadow-xs transition-opacity hover:border-plum hover:text-plum sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                  >
                    ›
                  </button>
                  <span className="pointer-events-none absolute bottom-3 left-3 bg-ivory/90 px-2.5 py-1 font-mono text-[10px] tracking-widest text-ink">
                    {activeImageIdx + 1} / {colorImages.length}
                  </span>
                </>
              ) : null}

              <button
                ref={zoomTriggerRef}
                type="button"
                onClick={() => setZoomOpen(true)}
                aria-label="Zoom product image"
                className="absolute right-3 bottom-3 inline-flex h-10 items-center gap-1.5 rounded-sm border border-hairline bg-ivory/95 px-3.5 text-xs font-semibold uppercase tracking-[0.1em] text-ink shadow-xs transition-colors hover:border-plum hover:text-plum"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  <line x1="11" y1="8" x2="11" y2="14" />
                  <line x1="8" y1="11" x2="14" y2="11" />
                </svg>
                <span>Zoom</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right 5 columns: Sticky Buying Panel */}
        <div className="lg:col-span-5">
          <div className="space-y-6 lg:sticky lg:top-28">
            <div className="border-b border-hairline pb-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
                {product.category.name} · {product.fabric}
              </p>
              <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                {product.name}
              </h1>
              <div className="mt-3 flex items-baseline gap-3">
                <p
                  data-testid="pdp-price"
                  className="text-2xl font-semibold text-plum"
                >
                  {formatPkr(displayPrice)}
                </p>
                <span className="text-xs text-muted">All prices in PKR · Tax incl.</span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                {product.description}
              </p>
            </div>

            {/* Color selector */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink">
                Color:{" "}
                <span className="font-normal normal-case text-muted">
                  {selectedColor}
                </span>
              </p>
              <div
                className="mt-2.5 flex flex-wrap gap-2.5"
                role="radiogroup"
                aria-label="Select color"
              >
                {product.colors.map((color) => {
                  const active = color === selectedColor;
                  return (
                    <button
                      key={color}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => handleColorSelect(color)}
                      className={`inline-flex h-11 items-center gap-2 rounded-sm border px-3.5 text-sm font-medium transition-colors ${
                        active
                          ? "border-plum bg-blush/70 text-plum"
                          : "border-hairline bg-white text-ink hover:border-plum/60"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="h-4 w-4 rounded-full border border-ink/25"
                        style={{
                          backgroundColor: COLOR_DOT_HEX[color] ?? "#4A1D33",
                        }}
                      />
                      <span>{color}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size selector + accessible Size Guide */}
            <div ref={sizeSectionRef}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink">
                  Size
                </p>
                <SizeGuideModal categorySlug={product.category.slug} />
              </div>

              <div
                className="mt-2.5 grid grid-cols-3 gap-2.5"
                role="radiogroup"
                aria-label="Select size"
              >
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
                      className={`flex h-12 flex-col items-center justify-center rounded-sm border text-sm font-semibold transition-colors ${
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

              <div className="mt-3 min-h-6 text-xs" aria-live="polite">
                {selectedVariant ? (
                  <p
                    data-testid="variant-stock-feedback"
                    className={`font-medium ${
                      selectedVariant.stock <= 2
                        ? "text-alert"
                        : "text-available"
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

            {/* Quantity stepper + Add to bag + Favorite (full-width CTA on mobile, inline on sm+) */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex h-12 items-center rounded-sm border border-hairline bg-white">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={!selectedVariant || qty <= 1}
                  onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                  className="h-12 w-11 text-base font-semibold text-ink transition-colors hover:bg-cream disabled:opacity-40"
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
                  className="h-12 w-11 text-base font-semibold text-ink transition-colors hover:bg-cream disabled:opacity-40"
                >
                  +
                </button>
              </div>

              <button
                ref={primaryAddBtnRef}
                type="button"
                disabled={!selectedVariant || adding}
                onClick={() => void handleAddToBag()}
                data-testid="add-to-bag-btn"
                className="order-3 inline-flex min-h-12 w-full items-center justify-center whitespace-nowrap rounded-sm bg-plum px-6 text-xs font-semibold uppercase tracking-[0.14em] text-ivory transition-colors hover:bg-plum-hover disabled:cursor-not-allowed disabled:opacity-50 sm:order-2 sm:w-auto sm:min-w-[200px] sm:flex-1"
              >
                {adding
                  ? "Adding..."
                  : selectedVariant
                    ? `Add to Bag · ${formatPkr(selectedVariant.pricePkr * qty)}`
                    : allSoldOut
                      ? "Sold Out"
                      : "Select a Size"}
              </button>

              <div className="order-2 ml-auto sm:order-3 sm:ml-0">
                <FavoriteButton
                  productId={product.id}
                  productName={product.name}
                  variant="pill"
                />
              </div>
            </div>

            {/* Delivery & Returns Box */}
            <div
              data-testid="pdp-delivery-summary"
              className="border border-hairline bg-cream/70 p-4 text-xs leading-relaxed text-ink"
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
                <Link
                  href="/returns"
                  className="font-semibold text-plum underline underline-offset-2"
                >
                  7-day demo returns
                </Link>
                .
              </p>
            </div>

            {/* Collapsible Editorial Accordions (Only Verified Product Metadata) */}
            <div className="divide-y divide-hairline border-y border-hairline text-sm">
              <details open className="group py-3.5">
                <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-ink">
                  <span>Fabric &amp; Silhouette</span>
                  <span
                    aria-hidden="true"
                    className="font-mono text-base text-muted transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <div className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-muted">
                  <p>
                    <strong className="text-ink">Fabric:</strong> {product.fabric}
                  </p>
                  <p>
                    <strong className="text-ink">Cut &amp; Notes:</strong>{" "}
                    {product.cutNotes || product.description}
                  </p>
                </div>
              </details>

              <details className="group py-3.5">
                <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-ink">
                  <span>Care Instructions</span>
                  <span
                    aria-hidden="true"
                    className="font-mono text-base text-muted transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-2.5 text-xs leading-relaxed text-muted">
                  {product.careNotes ||
                    "Cold gentle wash with mild detergent. Dry in shade."}
                </p>
              </details>

              <details className="group py-3.5">
                <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-ink">
                  <span>Shipping &amp; Returns</span>
                  <span
                    aria-hidden="true"
                    className="font-mono text-base text-muted transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <div className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-muted">
                  <p>{deliverySummary}.</p>
                  <p>
                    Demo orders ship to{" "}
                    {supportedCities.length > 0
                      ? supportedCities.join(", ")
                      : "supported Pakistani cities"}
                    .{" "}
                    <Link
                      href="/shipping"
                      className="font-medium text-plum underline"
                    >
                      Shipping details
                    </Link>{" "}
                    ·{" "}
                    <Link
                      href="/returns"
                      className="font-medium text-plum underline"
                    >
                      Returns policy
                    </Link>
                    .
                  </p>
                </div>
              </details>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Mobile Add-to-Bag Bar — only visible when primary CTA is outside viewport */}
      <div
        data-testid="sticky-mobile-bar"
        data-visible={stickyBarVisible ? "true" : "false"}
        aria-hidden={!stickyBarVisible}
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-ivory/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md transition-all duration-200 motion-reduce:transition-none md:hidden ${
          stickyBarVisible
            ? "visible translate-y-0 opacity-100"
            : "invisible pointer-events-none translate-y-full opacity-0"
        }`}
      >
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-serif text-base font-semibold text-ink">
              {product.name}
            </p>
            <p className="text-xs font-semibold text-plum">
              {formatPkr(selectedVariant ? selectedVariant.pricePkr * qty : displayPrice)}
              {selectedSize ? ` · ${selectedColor} / ${selectedSize}` : ` · ${selectedColor}`}
              {selectedVariant && qty > 1 ? ` × ${qty}` : ""}
            </p>
          </div>
          <button
            type="button"
            data-testid="sticky-add-to-bag-btn"
            tabIndex={stickyBarVisible ? 0 : -1}
            disabled={allSoldOut || adding || !stickyBarVisible}
            onClick={() => {
              if (selectedVariant) {
                void handleAddToBag();
              } else {
                const prefersReducedMotion = window.matchMedia(
                  "(prefers-reduced-motion: reduce)",
                ).matches;
                sizeSectionRef.current?.scrollIntoView({
                  behavior: prefersReducedMotion ? "auto" : "smooth",
                  block: "center",
                });
              }
            }}
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-sm bg-plum px-5 text-xs font-semibold uppercase tracking-[0.12em] text-ivory hover:bg-plum-hover disabled:opacity-50"
          >
            {allSoldOut
              ? "Sold Out"
              : adding
                ? "Adding..."
                : selectedVariant
                  ? "Add to Bag"
                  : "Choose Size"}
          </button>
        </div>
      </div>

      {/* Full-Screen Sharp Image Zoom Lightbox */}
      {zoomOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="animate-fade-in fixed inset-0 bg-ink/85 backdrop-blur-xs"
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
            className="animate-scale-in relative z-10 max-h-[94vh] w-full max-w-3xl overflow-auto border border-hairline bg-ivory p-3 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 px-1 pb-2.5">
              <p className="text-xs font-medium text-muted">
                {currentImage.alt}
                {colorImages.length > 1
                  ? ` (${activeImageIdx + 1} of ${colorImages.length})`
                  : ""}
              </p>
              <div className="flex items-center gap-1.5">
                {colorImages.length > 1 ? (
                  <>
                    <button
                      type="button"
                      aria-label="Previous zoomed image"
                      onClick={() =>
                        setActiveImageIdx(
                          (prev) =>
                            (prev - 1 + colorImages.length) % colorImages.length,
                        )
                      }
                      className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-hairline text-ink hover:border-plum hover:text-plum"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      aria-label="Next zoomed image"
                      onClick={() =>
                        setActiveImageIdx(
                          (prev) => (prev + 1) % colorImages.length,
                        )
                      }
                      className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-hairline text-ink hover:border-plum hover:text-plum"
                    >
                      ›
                    </button>
                  </>
                ) : null}
                <button
                  ref={zoomCloseRef}
                  type="button"
                  onClick={() => {
                    setZoomOpen(false);
                    requestAnimationFrame(() => zoomTriggerRef.current?.focus());
                  }}
                  aria-label="Close zoom view"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-ink hover:bg-cream"
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="relative aspect-[4/5] w-full overflow-hidden bg-cream">
              <SafeProductImage
                src={currentImage.path}
                alt={currentImage.alt}
                width={currentImage.width || 1122}
                height={currentImage.height || 1402}
                quality={95}
                sizes="(max-width: 768px) 100vw, 768px"
                className="h-full w-full object-contain"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

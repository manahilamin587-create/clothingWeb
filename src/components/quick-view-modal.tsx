"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { FavoriteButton } from "@/components/favorite-button";
import { COLOR_DOT_HEX } from "@/components/product-card";
import { SafeProductImage } from "@/components/safe-product-image";
import { useStore } from "@/components/store-provider";
import type { CatalogProduct, CatalogVariant } from "@/lib/catalog";
import { formatPkr } from "@/lib/pricing";

interface QuickViewModalProps {
  product: CatalogProduct;
  initialColor?: string;
  open: boolean;
  onClose: () => void;
}

export function QuickViewModal({
  product,
  initialColor,
  open,
  onClose,
}: QuickViewModalProps) {
  const { addToBag } = useStore();
  const closeRef = useRef<HTMLButtonElement>(null);

  const [selectedColor, setSelectedColor] = useState(
    initialColor || product.colors[0] || "",
  );
  const [selectedSize, setSelectedSize] = useState("");
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [adding, setAdding] = useState(false);

  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setSelectedColor(initialColor || product.colors[0] || "");
      setSelectedSize("");
      setActiveImageIdx(0);
    }
  }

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
        alt: product.coverImage.alt,
        width: product.coverImage.width ?? 1122,
        height: product.coverImage.height ?? 1402,
        sortPosition: 0,
        usageRights: "",
      },
    ];
  }, [product.images, product.coverImage, selectedColor]);

  const currentImage = colorImages[activeImageIdx] ?? colorImages[0];
  const displayPrice =
    selectedVariant?.pricePkr ?? colorVariants[0]?.pricePkr ?? product.minPricePkr;

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleColorChange = (nextColor: string) => {
    setSelectedColor(nextColor);
    setActiveImageIdx(0);
    const valid = product.variants.find(
      (v) => v.color === nextColor && v.size === selectedSize && v.stock > 0,
    );
    if (!valid) setSelectedSize("");
  };

  const handleQuickAdd = async () => {
    if (!selectedVariant || selectedVariant.stock <= 0) return;
    setAdding(true);
    try {
      await addToBag(
        selectedVariant.id,
        1,
        `${product.name} (${selectedVariant.color} ${selectedVariant.size})`,
      );
      onClose();
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="animate-fade-in fixed inset-0 bg-ink/55 backdrop-blur-[2px]"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Quick view: ${product.name}`}
        className="animate-scale-in relative z-10 max-h-[92vh] w-full max-w-3xl overflow-y-auto border border-hairline bg-ivory shadow-2xl"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute top-3 right-3 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full border border-hairline bg-ivory/95 text-ink transition-colors hover:border-plum hover:text-plum"
        >
          ✕
        </button>

        <div className="grid md:grid-cols-12">
          {/* Left: Gallery */}
          <div className="bg-cream md:col-span-6">
            <div className="relative aspect-[4/5] w-full overflow-hidden">
              <SafeProductImage
                src={currentImage.path}
                alt={currentImage.alt}
                fill
                sizes="(max-width: 768px) 100vw, 420px"
                className="object-cover"
              />
            </div>
            {colorImages.length > 1 ? (
              <div className="flex gap-2 border-t border-hairline bg-ivory p-2.5">
                {colorImages.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`Show ${idx === 0 ? "front" : "detail"} view`}
                    aria-current={idx === activeImageIdx ? "true" : undefined}
                    className={`relative aspect-[4/5] w-14 overflow-hidden border transition-colors ${
                      idx === activeImageIdx
                        ? "border-plum"
                        : "border-hairline opacity-75 hover:opacity-100"
                    }`}
                  >
                    <SafeProductImage
                      src={img.path}
                      alt={img.alt}
                      width={80}
                      height={100}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Right: Options & Quick Add */}
          <div className="flex flex-col justify-between p-5 sm:p-6 md:col-span-6">
            <div className="space-y-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
                  {product.category.name} · {product.fabric}
                </p>
                <h2 className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl">
                  {product.name}
                </h2>
                <p className="mt-1.5 text-lg font-semibold text-plum">
                  {formatPkr(displayPrice)}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  {product.description}
                </p>
              </div>

              {/* Color Swatches */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink">
                  Color:{" "}
                  <span className="font-normal normal-case text-muted">
                    {selectedColor}
                  </span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {product.colors.map((color) => {
                    const active = color === selectedColor;
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => handleColorChange(color)}
                        className={`inline-flex h-9 items-center gap-2 rounded-sm border px-3 text-xs font-medium transition-colors ${
                          active
                            ? "border-plum bg-blush/70 text-plum"
                            : "border-hairline bg-white text-ink hover:border-plum/60"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="h-3.5 w-3.5 rounded-full border border-ink/25"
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

              {/* Mandatory Size Selector */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink">
                  Select Size
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {colorVariants.map((variant) => {
                    const unavailable = variant.stock <= 0;
                    const active = selectedSize === variant.size && !unavailable;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        disabled={unavailable}
                        onClick={() => setSelectedSize(variant.size)}
                        className={`h-10 rounded-sm border text-xs font-semibold transition-colors ${
                          unavailable
                            ? "cursor-not-allowed border-dashed border-hairline bg-cream/60 text-muted line-through opacity-60"
                            : active
                              ? "border-plum bg-plum text-ivory"
                              : "border-hairline bg-white text-ink hover:border-plum"
                        }`}
                      >
                        {variant.size}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 min-h-4 text-xs text-muted">
                  {selectedVariant ? (
                    <span
                      className={
                        selectedVariant.stock <= 2
                          ? "font-medium text-alert"
                          : "font-medium text-available"
                      }
                    >
                      ●{" "}
                      {selectedVariant.stock <= 2
                        ? `Only ${selectedVariant.stock} left`
                        : "In stock"}
                    </span>
                  ) : product.totalStock === 0 ? (
                    <span className="font-medium text-alert">Sold out</span>
                  ) : (
                    "Select a size to add to bag."
                  )}
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-3 border-t border-hairline pt-4">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={!selectedVariant || adding}
                  onClick={() => void handleQuickAdd()}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-sm bg-plum px-5 text-xs font-semibold uppercase tracking-[0.14em] text-ivory transition-colors hover:bg-plum-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {adding
                    ? "Adding..."
                    : selectedVariant
                      ? `Add to Bag · ${formatPkr(selectedVariant.pricePkr)}`
                      : product.totalStock === 0
                        ? "Sold Out"
                        : "Select a Size"}
                </button>
                <FavoriteButton
                  productId={product.id}
                  productName={product.name}
                  variant="pill"
                />
              </div>

              <Link
                href={`/products/${product.slug}?color=${encodeURIComponent(selectedColor)}`}
                onClick={onClose}
                className="block text-center text-xs font-semibold uppercase tracking-[0.12em] text-plum underline decoration-plum/30 underline-offset-4 hover:decoration-plum"
              >
                View full product details →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

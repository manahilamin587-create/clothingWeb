"use client";

import { useSyncExternalStore } from "react";
import { useStore } from "@/components/store-provider";

const emptySubscribe = () => () => {};

interface FavoriteButtonProps {
  productId: string;
  productName: string;
  variant?: "icon" | "pill";
}

export function FavoriteButton({
  productId,
  productName,
  variant = "icon",
}: FavoriteButtonProps) {
  const { isWishlisted, toggleWishlist } = useStore();
  const hydrated = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const saved = hydrated && isWishlisted(productId);

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={() => void toggleWishlist(productId, productName)}
        aria-pressed={saved}
        className={`inline-flex h-12 items-center justify-center gap-2 rounded-md border px-4 text-sm font-semibold transition-colors ${
          saved
            ? "border-plum bg-blush text-plum"
            : "border-hairline bg-cream text-ink hover:border-plum"
        }`}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill={saved ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path d="M12 21s-6.7-4.35-9.33-8.08C.8 10.25 1.72 6.2 5.2 5.1c2.16-.68 4.46.15 5.8 1.94C12.34 5.25 14.64 4.42 16.8 5.1c3.48 1.1 4.4 5.15 2.53 7.82C18.7 16.65 12 21 12 21Z" />
        </svg>
        <span>{saved ? "Saved" : "Save"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void toggleWishlist(productId, productName)}
      aria-pressed={saved}
      aria-label={
        saved
          ? `Remove ${productName} from favorites`
          : `Save ${productName} to favorites`
      }
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border shadow-sm transition-colors ${
        saved
          ? "border-plum bg-plum text-ivory"
          : "border-hairline bg-ivory/90 text-ink hover:border-plum hover:text-plum"
      }`}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill={saved ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.9"
        aria-hidden="true"
      >
        <path d="M12 21s-6.7-4.35-9.33-8.08C.8 10.25 1.72 6.2 5.2 5.1c2.16-.68 4.46.15 5.8 1.94C12.34 5.25 14.64 4.42 16.8 5.1c3.48 1.1 4.4 5.15 2.53 7.82C18.7 16.65 12 21 12 21Z" />
      </svg>
    </button>
  );
}

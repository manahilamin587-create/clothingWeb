"use client";

import Image from "next/image";
import { useState } from "react";
import {
  FALLBACK_PRODUCT_IMAGE_PATH,
  PRODUCT_IMAGE_HEIGHT,
  PRODUCT_IMAGE_WIDTH,
  resolveSafeMediaPath,
} from "@/lib/media";

interface SafeProductImageProps {
  src: string | null | undefined;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
  priority?: boolean;
  sizes?: string;
}

export function SafeProductImage({
  src,
  alt,
  width = PRODUCT_IMAGE_WIDTH,
  height = PRODUCT_IMAGE_HEIGHT,
  className = "h-full w-full object-cover",
  priority = false,
  sizes,
}: SafeProductImageProps) {
  const initial = resolveSafeMediaPath(src);
  const [currentSrc, setCurrentSrc] = useState(initial);
  const [prevInitial, setPrevInitial] = useState(initial);

  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setCurrentSrc(initial);
  }

  return (
    <Image
      src={currentSrc}
      alt={alt}
      width={width}
      height={height}
      priority={priority}
      sizes={sizes}
      className={className}
      onError={() => {
        if (currentSrc !== FALLBACK_PRODUCT_IMAGE_PATH) {
          setCurrentSrc(FALLBACK_PRODUCT_IMAGE_PATH);
        }
      }}
    />
  );
}

"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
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
  fill?: boolean;
  className?: string;
  style?: CSSProperties;
  priority?: boolean;
  sizes?: string;
  quality?: number;
}

export function SafeProductImage({
  src,
  alt,
  width = PRODUCT_IMAGE_WIDTH,
  height = PRODUCT_IMAGE_HEIGHT,
  fill = false,
  className = "h-full w-full object-cover",
  style,
  priority = false,
  sizes,
  quality = 85,
}: SafeProductImageProps) {
  const initial = resolveSafeMediaPath(src);
  const [currentSrc, setCurrentSrc] = useState(initial);
  const [prevInitial, setPrevInitial] = useState(initial);

  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setCurrentSrc(initial);
  }

  const handleError = () => {
    if (currentSrc !== FALLBACK_PRODUCT_IMAGE_PATH) {
      setCurrentSrc(FALLBACK_PRODUCT_IMAGE_PATH);
    }
  };

  if (fill) {
    return (
      <Image
        src={currentSrc}
        alt={alt}
        fill
        priority={priority}
        sizes={sizes ?? "100vw"}
        quality={quality}
        style={style}
        className={className}
        onError={handleError}
      />
    );
  }

  return (
    <Image
      src={currentSrc}
      alt={alt}
      width={width}
      height={height}
      priority={priority}
      sizes={sizes}
      quality={quality}
      style={style}
      className={className}
      onError={handleError}
    />
  );
}

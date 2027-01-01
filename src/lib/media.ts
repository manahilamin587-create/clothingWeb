import {
  DEMO_CONCEPT_USAGE,
  findDemoProductAsset,
  findDemoProductAssetByLegacySvgPath,
  findDemoProductAssetByPath,
  findDemoProductAssetBySortPosition,
} from "@/lib/demo-assets";

export const PRODUCT_IMAGE_WIDTH = 800;
export const PRODUCT_IMAGE_HEIGHT = 1000;
export const FALLBACK_PRODUCT_IMAGE_PATH = "/images/products/fallback.svg";
export const DEMO_PLACEHOLDER_RIGHTS =
  "Loom & Petal original local placeholder graphic (replace with licensed photography before commercial launch).";

export interface ProductMediaItem {
  imageKey: string;
  path: string;
  alt: string;
  width: number;
  height: number;
  sortPosition: number;
  usageRights: string;
}

export function buildLocalMediaPair(input: {
  imageKey: string;
  productName: string;
  color: string;
  fabric: string;
}): [ProductMediaItem, ProductMediaItem] {
  const safeKey = input.imageKey.trim().toLowerCase();
  const validKey = /^[a-z0-9-]+$/.test(safeKey);

  if (!validKey) {
    return [
      {
        imageKey: input.imageKey,
        path: FALLBACK_PRODUCT_IMAGE_PATH,
        alt: `${input.productName} in ${input.color} — placeholder image`,
        width: PRODUCT_IMAGE_WIDTH,
        height: PRODUCT_IMAGE_HEIGHT,
        sortPosition: 0,
        usageRights: DEMO_PLACEHOLDER_RIGHTS,
      },
      {
        imageKey: input.imageKey,
        path: FALLBACK_PRODUCT_IMAGE_PATH,
        alt: `${input.productName} in ${input.color} — fabric detail placeholder`,
        width: PRODUCT_IMAGE_WIDTH,
        height: PRODUCT_IMAGE_HEIGHT,
        sortPosition: 1,
        usageRights: DEMO_PLACEHOLDER_RIGHTS,
      },
    ];
  }

  const mappedFront = findDemoProductAsset(safeKey, "front");
  const mappedDetail = findDemoProductAsset(safeKey, "detail");

  const front: ProductMediaItem = mappedFront
    ? {
        imageKey: safeKey,
        path: mappedFront.path,
        alt: mappedFront.alt,
        width: mappedFront.width,
        height: mappedFront.height,
        sortPosition: 0,
        usageRights: DEMO_CONCEPT_USAGE,
      }
    : {
        imageKey: safeKey,
        path: `/images/products/${safeKey}-front.svg`,
        alt: `${input.productName} in ${input.color} (${input.fabric}) — front view`,
        width: PRODUCT_IMAGE_WIDTH,
        height: PRODUCT_IMAGE_HEIGHT,
        sortPosition: 0,
        usageRights: DEMO_PLACEHOLDER_RIGHTS,
      };

  const detail: ProductMediaItem = mappedDetail
    ? {
        imageKey: safeKey,
        path: mappedDetail.path,
        alt: mappedDetail.alt,
        width: mappedDetail.width,
        height: mappedDetail.height,
        sortPosition: 1,
        usageRights: DEMO_CONCEPT_USAGE,
      }
    : {
        imageKey: safeKey,
        path: `/images/products/${safeKey}-detail.svg`,
        alt: `${input.productName} in ${input.color} (${input.fabric}) — fabric and tailoring detail`,
        width: PRODUCT_IMAGE_WIDTH,
        height: PRODUCT_IMAGE_HEIGHT,
        sortPosition: 1,
        usageRights: DEMO_PLACEHOLDER_RIGHTS,
      };

  return [front, detail];
}

/**
 * Resolves a product image path safely:
 * - Allows local `/images/products/` and `/images/campaign/` paths.
 * - Transparently upgrades mapped legacy demo SVG paths to their mapped WebP concept assets.
 * - Preserves genuine custom uploaded product assets and unmapped paths untouched.
 */
export function resolveSafeMediaPath(path: string | null | undefined): string {
  if (!path || typeof path !== "string") {
    return FALLBACK_PRODUCT_IMAGE_PATH;
  }
  const trimmed = path.trim();
  if (
    !trimmed.startsWith("/images/products/") &&
    !trimmed.startsWith("/images/campaign/")
  ) {
    return FALLBACK_PRODUCT_IMAGE_PATH;
  }

  const mappedFromSvg = findDemoProductAssetByLegacySvgPath(trimmed);
  if (mappedFromSvg) {
    return mappedFromSvg.path;
  }

  return trimmed;
}

/**
 * Resolves full image metadata (path, alt, dimensions, provenance) for a DB `product_images` row.
 * Upgrades only mapped demo SVG rows (or mapped concept WebP rows) to the supplied WebP dimensions
 * and descriptive alt text, while preserving genuine custom/uploaded media intact.
 */
export function resolveProductImageRecord(input: {
  imageKey?: string | null;
  sortPosition?: number | null;
  path: string | null | undefined;
  alt?: string | null;
  width?: number | null;
  height?: number | null;
  usageRights?: string | null;
  fallbackAlt?: string;
}): {
  path: string;
  alt: string;
  width: number;
  height: number;
  usageRights: string;
} {
  const rawPath = typeof input.path === "string" ? input.path.trim() : "";

  // Case 1: DB row points to a legacy mapped demo SVG -> upgrade to mapped concept WebP
  const mappedFromSvg = findDemoProductAssetByLegacySvgPath(rawPath);
  if (mappedFromSvg) {
    return {
      path: mappedFromSvg.path,
      alt: mappedFromSvg.alt,
      width: mappedFromSvg.width,
      height: mappedFromSvg.height,
      usageRights: DEMO_CONCEPT_USAGE,
    };
  }

  // Case 2: DB row already points to a mapped concept WebP -> preserve exact metadata
  const mappedFromWebp = findDemoProductAssetByPath(rawPath);
  if (mappedFromWebp) {
    return {
      path: mappedFromWebp.path,
      alt: input.alt?.trim() || mappedFromWebp.alt,
      width: mappedFromWebp.width,
      height: mappedFromWebp.height,
      usageRights: input.usageRights?.trim() || DEMO_CONCEPT_USAGE,
    };
  }

  // Case 3: DB row has a legacy demo SVG path matching imageKey + sortPosition (only when .svg)
  if (
    rawPath.startsWith("/images/products/") &&
    rawPath.endsWith(".svg") &&
    input.imageKey &&
    typeof input.sortPosition === "number"
  ) {
    const mappedBySlot = findDemoProductAssetBySortPosition(
      input.imageKey,
      input.sortPosition,
    );
    if (mappedBySlot) {
      return {
        path: mappedBySlot.path,
        alt: mappedBySlot.alt,
        width: mappedBySlot.width,
        height: mappedBySlot.height,
        usageRights: DEMO_CONCEPT_USAGE,
      };
    }
  }

  // Case 4: Genuine uploaded media, unmapped product asset, or fallback
  return {
    path: resolveSafeMediaPath(rawPath),
    alt: input.alt?.trim() || input.fallbackAlt || "Loom & Petal garment",
    width:
      typeof input.width === "number" && input.width > 0
        ? input.width
        : PRODUCT_IMAGE_WIDTH,
    height:
      typeof input.height === "number" && input.height > 0
        ? input.height
        : PRODUCT_IMAGE_HEIGHT,
    usageRights: input.usageRights?.trim() || DEMO_PLACEHOLDER_RIGHTS,
  };
}

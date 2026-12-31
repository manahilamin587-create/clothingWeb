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

  return [
    {
      imageKey: safeKey,
      path: `/images/products/${safeKey}-front.svg`,
      alt: `${input.productName} in ${input.color} (${input.fabric}) — front view`,
      width: PRODUCT_IMAGE_WIDTH,
      height: PRODUCT_IMAGE_HEIGHT,
      sortPosition: 0,
      usageRights: DEMO_PLACEHOLDER_RIGHTS,
    },
    {
      imageKey: safeKey,
      path: `/images/products/${safeKey}-detail.svg`,
      alt: `${input.productName} in ${input.color} (${input.fabric}) — fabric and tailoring detail`,
      width: PRODUCT_IMAGE_WIDTH,
      height: PRODUCT_IMAGE_HEIGHT,
      sortPosition: 1,
      usageRights: DEMO_PLACEHOLDER_RIGHTS,
    },
  ];
}

export function resolveSafeMediaPath(path: string | null | undefined): string {
  if (!path || typeof path !== "string" || !path.startsWith("/images/products/")) {
    return FALLBACK_PRODUCT_IMAGE_PATH;
  }
  return path;
}

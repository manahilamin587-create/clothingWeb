/**
 * Typed registry of supplied AI-generated portfolio demo concept imagery.
 *
 * Provenance:
 * - Source: "ai_generated_concept"
 * - Usage: Synthetic portfolio demo imagery. Garment details are illustrative. No real product or model photography is claimed.
 * - Commercial approval: false (replace with verified photos of actual garments
 *   before using the storefront to sell physical inventory).
 * - Draft styles (e.g. rida-summer-pants) are intentionally excluded and kept private.
 */

export const DEMO_CONCEPT_SOURCE = "ai_generated_concept" as const;
export const DEMO_CONCEPT_USAGE = "Synthetic portfolio demo imagery. Garment details are illustrative. No real product or model photography is claimed.";

export interface DemoProductAsset {
  imageKey: string;
  productSlug: string;
  productName: string;
  color: string;
  view: "front" | "detail";
  sortPosition: 0 | 1;
  path: string;
  alt: string;
  width: number;
  height: number;
}

export type CampaignAssetSlot =
  | "hero-summer-loom"
  | "category-kurtas"
  | "category-sets"
  | "category-shirts"
  | "category-trousers"
  | "editorial-summer-loom";

export interface DemoCampaignAsset {
  slot: CampaignAssetSlot;
  productsShown: readonly string[];
  path: string;
  alt: string;
  objectPosition: string;
  width: number;
  height: number;
}

export const DEMO_PRODUCT_CONCEPT_ASSETS: readonly DemoProductAsset[] = [
  {
    "imageKey": "amal-linen-kurta-ink",
    "productSlug": "amal-linen-kurta",
    "productName": "Amal Linen Kurta",
    "color": "Ink",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/amal-linen-kurta-ink-front.webp",
    "alt": "Amal Linen Kurta in Ink — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "amal-linen-kurta-ink",
    "productSlug": "amal-linen-kurta",
    "productName": "Amal Linen Kurta",
    "color": "Ink",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/amal-linen-kurta-ink-detail.webp",
    "alt": "Amal Linen Kurta in Ink — deep linen pocket and woven texture",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "amal-linen-kurta-oat",
    "productSlug": "amal-linen-kurta",
    "productName": "Amal Linen Kurta",
    "color": "Oat",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/amal-linen-kurta-oat-front.webp",
    "alt": "Amal Linen Kurta in Oat — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "amal-linen-kurta-oat",
    "productSlug": "amal-linen-kurta",
    "productName": "Amal Linen Kurta",
    "color": "Oat",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/amal-linen-kurta-oat-detail.webp",
    "alt": "Amal Linen Kurta in Oat — deep linen pocket and woven texture",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "ayla-camp-shirt-olive",
    "productSlug": "ayla-camp-shirt",
    "productName": "Ayla Camp Shirt",
    "color": "Olive",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/ayla-camp-shirt-olive-front.webp",
    "alt": "Ayla Camp Shirt in Olive — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "ayla-camp-shirt-olive",
    "productSlug": "ayla-camp-shirt",
    "productName": "Ayla Camp Shirt",
    "color": "Olive",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/ayla-camp-shirt-olive-detail.webp",
    "alt": "Ayla Camp Shirt in Olive — open camp collar and linen texture",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "ayla-camp-shirt-rose",
    "productSlug": "ayla-camp-shirt",
    "productName": "Ayla Camp Shirt",
    "color": "Rose",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/ayla-camp-shirt-rose-front.webp",
    "alt": "Ayla Camp Shirt in Rose — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "ayla-camp-shirt-rose",
    "productSlug": "ayla-camp-shirt",
    "productName": "Ayla Camp Shirt",
    "color": "Rose",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/ayla-camp-shirt-rose-detail.webp",
    "alt": "Ayla Camp Shirt in Rose — open camp collar and linen texture",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "dara-pleated-set-oat",
    "productSlug": "dara-pleated-set",
    "productName": "Dara Pleated Set",
    "color": "Oat",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/dara-pleated-set-oat-front.webp",
    "alt": "Dara Pleated Set in Oat — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "dara-pleated-set-oat",
    "productSlug": "dara-pleated-set",
    "productName": "Dara Pleated Set",
    "color": "Oat",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/dara-pleated-set-oat-detail.webp",
    "alt": "Dara Pleated Set in Oat — stitched pintucks on either side of the placket",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "dara-pleated-set-sand",
    "productSlug": "dara-pleated-set",
    "productName": "Dara Pleated Set",
    "color": "Sand",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/dara-pleated-set-sand-front.webp",
    "alt": "Dara Pleated Set in Sand — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "dara-pleated-set-sand",
    "productSlug": "dara-pleated-set",
    "productName": "Dara Pleated Set",
    "color": "Sand",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/dara-pleated-set-sand-detail.webp",
    "alt": "Dara Pleated Set in Sand — stitched pintucks on either side of the placket",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "gul-garden-set-rose",
    "productSlug": "gul-garden-set",
    "productName": "Gul Garden Set",
    "color": "Rose",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/gul-garden-set-rose-front.webp",
    "alt": "Gul Garden Set in Rose — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "gul-garden-set-rose",
    "productSlug": "gul-garden-set",
    "productName": "Gul Garden Set",
    "color": "Rose",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/gul-garden-set-rose-detail.webp",
    "alt": "Gul Garden Set in Rose — tunic neckline with the floral print and fine stitching",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "gul-garden-set-sage",
    "productSlug": "gul-garden-set",
    "productName": "Gul Garden Set",
    "color": "Sage",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/gul-garden-set-sage-front.webp",
    "alt": "Gul Garden Set in Sage — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "gul-garden-set-sage",
    "productSlug": "gul-garden-set",
    "productName": "Gul Garden Set",
    "color": "Sage",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/gul-garden-set-sage-detail.webp",
    "alt": "Gul Garden Set in Sage — tunic neckline with the floral print and fine stitching",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "hira-pleat-kurta-olive",
    "productSlug": "hira-pleat-kurta",
    "productName": "Hira Pleat Kurta",
    "color": "Olive",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/hira-pleat-kurta-olive-front.webp",
    "alt": "Hira Pleat Kurta in Olive — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "hira-pleat-kurta-olive",
    "productSlug": "hira-pleat-kurta",
    "productName": "Hira Pleat Kurta",
    "color": "Olive",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/hira-pleat-kurta-olive-detail.webp",
    "alt": "Hira Pleat Kurta in Olive — front pleats at the neckline",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "hira-pleat-kurta-sand",
    "productSlug": "hira-pleat-kurta",
    "productName": "Hira Pleat Kurta",
    "color": "Sand",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/hira-pleat-kurta-sand-front.webp",
    "alt": "Hira Pleat Kurta in Sand — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "hira-pleat-kurta-sand",
    "productSlug": "hira-pleat-kurta",
    "productName": "Hira Pleat Kurta",
    "color": "Sand",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/hira-pleat-kurta-sand-detail.webp",
    "alt": "Hira Pleat Kurta in Sand — front pleats at the neckline",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "ina-lounge-set-rust",
    "productSlug": "ina-lounge-set",
    "productName": "Ina Lounge Set",
    "color": "Rust",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/ina-lounge-set-rust-front.webp",
    "alt": "Ina Lounge Set in Rust — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "ina-lounge-set-rust",
    "productSlug": "ina-lounge-set",
    "productName": "Ina Lounge Set",
    "color": "Rust",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/ina-lounge-set-rust-detail.webp",
    "alt": "Ina Lounge Set in Rust — piped notch collar",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "ina-lounge-set-sand",
    "productSlug": "ina-lounge-set",
    "productName": "Ina Lounge Set",
    "color": "Sand",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/ina-lounge-set-sand-front.webp",
    "alt": "Ina Lounge Set in Sand — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "ina-lounge-set-sand",
    "productSlug": "ina-lounge-set",
    "productName": "Ina Lounge Set",
    "color": "Sand",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/ina-lounge-set-sand-detail.webp",
    "alt": "Ina Lounge Set in Sand — piped notch collar",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "ira-wide-pants-indigo",
    "productSlug": "ira-wide-pants",
    "productName": "Ira Wide Pants",
    "color": "Indigo",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/ira-wide-pants-indigo-front.webp",
    "alt": "Ira Wide Pants in Indigo — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "ira-wide-pants-indigo",
    "productSlug": "ira-wide-pants",
    "productName": "Ira Wide Pants",
    "color": "Indigo",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/ira-wide-pants-indigo-detail.webp",
    "alt": "Ira Wide Pants in Indigo — flat waistband and linen weave at the hip",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "ira-wide-pants-oat",
    "productSlug": "ira-wide-pants",
    "productName": "Ira Wide Pants",
    "color": "Oat",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/ira-wide-pants-oat-front.webp",
    "alt": "Ira Wide Pants in Oat — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "ira-wide-pants-oat",
    "productSlug": "ira-wide-pants",
    "productName": "Ira Wide Pants",
    "color": "Oat",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/ira-wide-pants-oat-detail.webp",
    "alt": "Ira Wide Pants in Oat — flat waistband and linen weave at the hip",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "laleh-block-kurta-indigo",
    "productSlug": "laleh-block-kurta",
    "productName": "Laleh Block Kurta",
    "color": "Indigo",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/laleh-block-kurta-indigo-front.webp",
    "alt": "Laleh Block Kurta in Indigo — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "laleh-block-kurta-indigo",
    "productSlug": "laleh-block-kurta",
    "productName": "Laleh Block Kurta",
    "color": "Indigo",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/laleh-block-kurta-indigo-detail.webp",
    "alt": "Laleh Block Kurta in Indigo — contrasting piping around the neckline and tiny printed motifs",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "laleh-block-kurta-rust",
    "productSlug": "laleh-block-kurta",
    "productName": "Laleh Block Kurta",
    "color": "Rust",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/laleh-block-kurta-rust-front.webp",
    "alt": "Laleh Block Kurta in Rust — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "laleh-block-kurta-rust",
    "productSlug": "laleh-block-kurta",
    "productName": "Laleh Block Kurta",
    "color": "Rust",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/laleh-block-kurta-rust-detail.webp",
    "alt": "Laleh Block Kurta in Rust — contrasting piping around the neckline and tiny printed motifs",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "lina-wrap-shirt-indigo",
    "productSlug": "lina-wrap-shirt",
    "productName": "Lina Wrap Shirt",
    "color": "Indigo",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/lina-wrap-shirt-indigo-front.webp",
    "alt": "Lina Wrap Shirt in Indigo — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "lina-wrap-shirt-indigo",
    "productSlug": "lina-wrap-shirt",
    "productName": "Lina Wrap Shirt",
    "color": "Indigo",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/lina-wrap-shirt-indigo-detail.webp",
    "alt": "Lina Wrap Shirt in Indigo — wrap tie and waist seam at the side",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "lina-wrap-shirt-rose",
    "productSlug": "lina-wrap-shirt",
    "productName": "Lina Wrap Shirt",
    "color": "Rose",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/lina-wrap-shirt-rose-front.webp",
    "alt": "Lina Wrap Shirt in Rose — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "lina-wrap-shirt-rose",
    "productSlug": "lina-wrap-shirt",
    "productName": "Lina Wrap Shirt",
    "color": "Rose",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/lina-wrap-shirt-rose-detail.webp",
    "alt": "Lina Wrap Shirt in Rose — wrap tie and waist seam at the side",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "maha-tapered-pants-olive",
    "productSlug": "maha-tapered-pants",
    "productName": "Maha Tapered Pants",
    "color": "Olive",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/maha-tapered-pants-olive-front.webp",
    "alt": "Maha Tapered Pants in Olive — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "maha-tapered-pants-olive",
    "productSlug": "maha-tapered-pants",
    "productName": "Maha Tapered Pants",
    "color": "Olive",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/maha-tapered-pants-olive-detail.webp",
    "alt": "Maha Tapered Pants in Olive — slit hem at one outer ankle and topstitching",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "maha-tapered-pants-sand",
    "productSlug": "maha-tapered-pants",
    "productName": "Maha Tapered Pants",
    "color": "Sand",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/maha-tapered-pants-sand-front.webp",
    "alt": "Maha Tapered Pants in Sand — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "maha-tapered-pants-sand",
    "productSlug": "maha-tapered-pants",
    "productName": "Maha Tapered Pants",
    "color": "Sand",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/maha-tapered-pants-sand-detail.webp",
    "alt": "Maha Tapered Pants in Sand — slit hem at one outer ankle and topstitching",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "mehr-lawn-kurta-rose",
    "productSlug": "mehr-lawn-kurta",
    "productName": "Mehr Lawn Kurta",
    "color": "Rose",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/mehr-lawn-kurta-rose-front.webp",
    "alt": "Mehr Lawn Kurta in Rose — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "mehr-lawn-kurta-rose",
    "productSlug": "mehr-lawn-kurta",
    "productName": "Mehr Lawn Kurta",
    "color": "Rose",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/mehr-lawn-kurta-rose-detail.webp",
    "alt": "Mehr Lawn Kurta in Rose — gathered wrist cuff, delicate folds feeding into cuff band",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "mehr-lawn-kurta-sage",
    "productSlug": "mehr-lawn-kurta",
    "productName": "Mehr Lawn Kurta",
    "color": "Sage",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/mehr-lawn-kurta-sage-front.webp",
    "alt": "Mehr Lawn Kurta in Sage — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "mehr-lawn-kurta-sage",
    "productSlug": "mehr-lawn-kurta",
    "productName": "Mehr Lawn Kurta",
    "color": "Sage",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/mehr-lawn-kurta-sage-detail.webp",
    "alt": "Mehr Lawn Kurta in Sage — gathered wrist cuff, delicate folds feeding into cuff band",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "mina-lounge-pants-rose",
    "productSlug": "mina-lounge-pants",
    "productName": "Mina Lounge Pants",
    "color": "Rose",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/mina-lounge-pants-rose-front.webp",
    "alt": "Mina Lounge Pants in Rose — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "mina-lounge-pants-rose",
    "productSlug": "mina-lounge-pants",
    "productName": "Mina Lounge Pants",
    "color": "Rose",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/mina-lounge-pants-rose-detail.webp",
    "alt": "Mina Lounge Pants in Rose — drawstring knot and gathered waistband",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "mina-lounge-pants-sage",
    "productSlug": "mina-lounge-pants",
    "productName": "Mina Lounge Pants",
    "color": "Sage",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/mina-lounge-pants-sage-front.webp",
    "alt": "Mina Lounge Pants in Sage — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "mina-lounge-pants-sage",
    "productSlug": "mina-lounge-pants",
    "productName": "Mina Lounge Pants",
    "color": "Sage",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/mina-lounge-pants-sage-detail.webp",
    "alt": "Mina Lounge Pants in Sage — drawstring knot and gathered waistband",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "mira-long-shirt-sage",
    "productSlug": "mira-long-shirt",
    "productName": "Mira Long Shirt",
    "color": "Sage",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/mira-long-shirt-sage-front.webp",
    "alt": "Mira Long Shirt in Sage — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "mira-long-shirt-sage",
    "productSlug": "mira-long-shirt",
    "productName": "Mira Long Shirt",
    "color": "Sage",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/mira-long-shirt-sage-detail.webp",
    "alt": "Mira Long Shirt in Sage — split side seam at the lower shirt hem",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "mira-long-shirt-sand",
    "productSlug": "mira-long-shirt",
    "productName": "Mira Long Shirt",
    "color": "Sand",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/mira-long-shirt-sand-front.webp",
    "alt": "Mira Long Shirt in Sand — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "mira-long-shirt-sand",
    "productSlug": "mira-long-shirt",
    "productName": "Mira Long Shirt",
    "color": "Sand",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/mira-long-shirt-sand-detail.webp",
    "alt": "Mira Long Shirt in Sand — split side seam at the lower shirt hem",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "nisa-collar-kurta-ink",
    "productSlug": "nisa-collar-kurta",
    "productName": "Nisa Collar Kurta",
    "color": "Ink",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/nisa-collar-kurta-ink-front.webp",
    "alt": "Nisa Collar Kurta in Ink — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "nisa-collar-kurta-ink",
    "productSlug": "nisa-collar-kurta",
    "productName": "Nisa Collar Kurta",
    "color": "Ink",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/nisa-collar-kurta-ink-detail.webp",
    "alt": "Nisa Collar Kurta in Ink — pointed collar and fabric covered buttons",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "nisa-collar-kurta-sage",
    "productSlug": "nisa-collar-kurta",
    "productName": "Nisa Collar Kurta",
    "color": "Sage",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/nisa-collar-kurta-sage-front.webp",
    "alt": "Nisa Collar Kurta in Sage — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "nisa-collar-kurta-sage",
    "productSlug": "nisa-collar-kurta",
    "productName": "Nisa Collar Kurta",
    "color": "Sage",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/nisa-collar-kurta-sage-detail.webp",
    "alt": "Nisa Collar Kurta in Sage — pointed collar and fabric covered buttons",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "noor-cotton-kurta-indigo",
    "productSlug": "noor-cotton-kurta",
    "productName": "Noor Cotton Kurta",
    "color": "Indigo",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/noor-cotton-kurta-indigo-front.webp",
    "alt": "Noor Cotton Kurta in Indigo — front view",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "noor-cotton-kurta-indigo",
    "productSlug": "noor-cotton-kurta",
    "productName": "Noor Cotton Kurta",
    "color": "Indigo",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/noor-cotton-kurta-indigo-detail.webp",
    "alt": "Noor Cotton Kurta in Indigo — band collar and fabric-covered buttons",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "noor-cotton-kurta-sand",
    "productSlug": "noor-cotton-kurta",
    "productName": "Noor Cotton Kurta",
    "color": "Sand",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/noor-cotton-kurta-sand-front.webp",
    "alt": "Noor Cotton Kurta in Sand — front view",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "noor-cotton-kurta-sand",
    "productSlug": "noor-cotton-kurta",
    "productName": "Noor Cotton Kurta",
    "color": "Sand",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/noor-cotton-kurta-sand-detail.webp",
    "alt": "Noor Cotton Kurta in Sand — band collar and fabric-covered buttons",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "raya-work-shirt-indigo",
    "productSlug": "raya-work-shirt",
    "productName": "Raya Work Shirt",
    "color": "Indigo",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/raya-work-shirt-indigo-front.webp",
    "alt": "Raya Work Shirt in Indigo — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "raya-work-shirt-indigo",
    "productSlug": "raya-work-shirt",
    "productName": "Raya Work Shirt",
    "color": "Indigo",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/raya-work-shirt-indigo-detail.webp",
    "alt": "Raya Work Shirt in Indigo — pointed collar, shoulder stitching and placket",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "raya-work-shirt-oat",
    "productSlug": "raya-work-shirt",
    "productName": "Raya Work Shirt",
    "color": "Oat",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/raya-work-shirt-oat-front.webp",
    "alt": "Raya Work Shirt in Oat — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "raya-work-shirt-oat",
    "productSlug": "raya-work-shirt",
    "productName": "Raya Work Shirt",
    "color": "Oat",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/raya-work-shirt-oat-detail.webp",
    "alt": "Raya Work Shirt in Oat — pointed collar, shoulder stitching and placket",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "rumi-travel-set-ink",
    "productSlug": "rumi-travel-set",
    "productName": "Rumi Travel Set",
    "color": "Ink",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/rumi-travel-set-ink-front.webp",
    "alt": "Rumi Travel Set in Ink — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "rumi-travel-set-ink",
    "productSlug": "rumi-travel-set",
    "productName": "Rumi Travel Set",
    "color": "Ink",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/rumi-travel-set-ink-detail.webp",
    "alt": "Rumi Travel Set in Ink — flap chest pocket and shirt placket",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "rumi-travel-set-olive",
    "productSlug": "rumi-travel-set",
    "productName": "Rumi Travel Set",
    "color": "Olive",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/rumi-travel-set-olive-front.webp",
    "alt": "Rumi Travel Set in Olive — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "rumi-travel-set-olive",
    "productSlug": "rumi-travel-set",
    "productName": "Rumi Travel Set",
    "color": "Olive",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/rumi-travel-set-olive-detail.webp",
    "alt": "Rumi Travel Set in Olive — flap chest pocket and shirt placket",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "safa-summer-set-indigo",
    "productSlug": "safa-summer-set",
    "productName": "Safa Summer Set",
    "color": "Indigo",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/safa-summer-set-indigo-front.webp",
    "alt": "Safa Summer Set in Indigo — front view",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "safa-summer-set-indigo",
    "productSlug": "safa-summer-set",
    "productName": "Safa Summer Set",
    "color": "Indigo",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/safa-summer-set-indigo-detail.webp",
    "alt": "Safa Summer Set in Indigo — slit neckline and edge stitching",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "safa-summer-set-rose",
    "productSlug": "safa-summer-set",
    "productName": "Safa Summer Set",
    "color": "Rose",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/safa-summer-set-rose-front.webp",
    "alt": "Safa Summer Set in Rose — front view",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "safa-summer-set-rose",
    "productSlug": "safa-summer-set",
    "productName": "Safa Summer Set",
    "color": "Rose",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/safa-summer-set-rose-detail.webp",
    "alt": "Safa Summer Set in Rose — slit neckline and edge stitching",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "sahar-straight-pants-ink",
    "productSlug": "sahar-straight-pants",
    "productName": "Sahar Straight Pants",
    "color": "Ink",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/sahar-straight-pants-ink-front.webp",
    "alt": "Sahar Straight Pants in Ink — front view",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "sahar-straight-pants-ink",
    "productSlug": "sahar-straight-pants",
    "productName": "Sahar Straight Pants",
    "color": "Ink",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/sahar-straight-pants-ink-detail.webp",
    "alt": "Sahar Straight Pants in Ink — waistband and side pocket",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "sahar-straight-pants-sand",
    "productSlug": "sahar-straight-pants",
    "productName": "Sahar Straight Pants",
    "color": "Sand",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/sahar-straight-pants-sand-front.webp",
    "alt": "Sahar Straight Pants in Sand — front view",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "sahar-straight-pants-sand",
    "productSlug": "sahar-straight-pants",
    "productName": "Sahar Straight Pants",
    "color": "Sand",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/sahar-straight-pants-sand-detail.webp",
    "alt": "Sahar Straight Pants in Sand — waistband and side pocket",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "sana-stripe-shirt-ink",
    "productSlug": "sana-stripe-shirt",
    "productName": "Sana Stripe Shirt",
    "color": "Ink",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/sana-stripe-shirt-ink-front.webp",
    "alt": "Sana Stripe Shirt in Ink — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "sana-stripe-shirt-ink",
    "productSlug": "sana-stripe-shirt",
    "productName": "Sana Stripe Shirt",
    "color": "Ink",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/sana-stripe-shirt-ink-detail.webp",
    "alt": "Sana Stripe Shirt in Ink — buttoned cuff and fine vertical stripes",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "sana-stripe-shirt-rust",
    "productSlug": "sana-stripe-shirt",
    "productName": "Sana Stripe Shirt",
    "color": "Rust",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/sana-stripe-shirt-rust-front.webp",
    "alt": "Sana Stripe Shirt in Rust — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "sana-stripe-shirt-rust",
    "productSlug": "sana-stripe-shirt",
    "productName": "Sana Stripe Shirt",
    "color": "Rust",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/sana-stripe-shirt-rust-detail.webp",
    "alt": "Sana Stripe Shirt in Rust — buttoned cuff and fine vertical stripes",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "tara-everyday-shirt-ink",
    "productSlug": "tara-everyday-shirt",
    "productName": "Tara Everyday Shirt",
    "color": "Ink",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/tara-everyday-shirt-ink-front.webp",
    "alt": "Tara Everyday Shirt in Ink — front view",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "tara-everyday-shirt-ink",
    "productSlug": "tara-everyday-shirt",
    "productName": "Tara Everyday Shirt",
    "color": "Ink",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/tara-everyday-shirt-ink-detail.webp",
    "alt": "Tara Everyday Shirt in Ink — chest pocket and button placket",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "tara-everyday-shirt-oat",
    "productSlug": "tara-everyday-shirt",
    "productName": "Tara Everyday Shirt",
    "color": "Oat",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/tara-everyday-shirt-oat-front.webp",
    "alt": "Tara Everyday Shirt in Oat — front view",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "tara-everyday-shirt-oat",
    "productSlug": "tara-everyday-shirt",
    "productName": "Tara Everyday Shirt",
    "color": "Oat",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/tara-everyday-shirt-oat-detail.webp",
    "alt": "Tara Everyday Shirt in Oat — chest pocket and button placket",
    "width": 1122,
    "height": 1402
  },
  {
    "imageKey": "zia-pleated-pants-ink",
    "productSlug": "zia-pleated-pants",
    "productName": "Zia Pleated Pants",
    "color": "Ink",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/zia-pleated-pants-ink-front.webp",
    "alt": "Zia Pleated Pants in Ink — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "zia-pleated-pants-ink",
    "productSlug": "zia-pleated-pants",
    "productName": "Zia Pleated Pants",
    "color": "Ink",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/zia-pleated-pants-ink-detail.webp",
    "alt": "Zia Pleated Pants in Ink — front pleats meeting the waistband",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "zia-pleated-pants-oat",
    "productSlug": "zia-pleated-pants",
    "productName": "Zia Pleated Pants",
    "color": "Oat",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/zia-pleated-pants-oat-front.webp",
    "alt": "Zia Pleated Pants in Oat — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "zia-pleated-pants-oat",
    "productSlug": "zia-pleated-pants",
    "productName": "Zia Pleated Pants",
    "color": "Oat",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/zia-pleated-pants-oat-detail.webp",
    "alt": "Zia Pleated Pants in Oat — front pleats meeting the waistband",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "zoya-linen-set-oat",
    "productSlug": "zoya-linen-set",
    "productName": "Zoya Linen Set",
    "color": "Oat",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/zoya-linen-set-oat-front.webp",
    "alt": "Zoya Linen Set in Oat — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "zoya-linen-set-oat",
    "productSlug": "zoya-linen-set",
    "productName": "Zoya Linen Set",
    "color": "Oat",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/zoya-linen-set-oat-detail.webp",
    "alt": "Zoya Linen Set in Oat — camp collar, shell buttons and linen texture",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "zoya-linen-set-rust",
    "productSlug": "zoya-linen-set",
    "productName": "Zoya Linen Set",
    "color": "Rust",
    "view": "front",
    "sortPosition": 0,
    "path": "/images/products/zoya-linen-set-rust-front.webp",
    "alt": "Zoya Linen Set in Rust — front view",
    "width": 800,
    "height": 1000
  },
  {
    "imageKey": "zoya-linen-set-rust",
    "productSlug": "zoya-linen-set",
    "productName": "Zoya Linen Set",
    "color": "Rust",
    "view": "detail",
    "sortPosition": 1,
    "path": "/images/products/zoya-linen-set-rust-detail.webp",
    "alt": "Zoya Linen Set in Rust — camp collar, shell buttons and linen texture",
    "width": 800,
    "height": 1000
  }
];

export const DEMO_CAMPAIGN_CONCEPT_ASSETS: Record<
  CampaignAssetSlot,
  DemoCampaignAsset
> = {
  "hero-summer-loom": {
    "slot": "hero-summer-loom",
    "productsShown": [
      "noor-cotton-kurta-indigo"
    ],
    "path": "/images/campaign/hero-summer-loom.webp",
    "alt": "Model in the indigo Noor Cotton Kurta beside a courtyard arch",
    "objectPosition": "72% 35%",
    "width": 1921,
    "height": 819
  },
  "category-kurtas": {
    "slot": "category-kurtas",
    "productsShown": [
      "noor-cotton-kurta-sand"
    ],
    "path": "/images/campaign/category-kurtas.webp",
    "alt": "Sand Noor Cotton Kurta with ivory trousers in a carved doorway",
    "objectPosition": "50% 45%",
    "width": 1122,
    "height": 1402
  },
  "category-sets": {
    "slot": "category-sets",
    "productsShown": [
      "safa-summer-set-rose"
    ],
    "path": "/images/campaign/category-sets.webp",
    "alt": "Dusty rose Safa Summer Set with a matching tunic and trousers",
    "objectPosition": "50% 50%",
    "width": 1122,
    "height": 1402
  },
  "category-shirts": {
    "slot": "category-shirts",
    "productsShown": [
      "tara-everyday-shirt-ink"
    ],
    "path": "/images/campaign/category-shirts.webp",
    "alt": "Ink Tara Everyday Shirt with a patch pocket and relaxed sleeves",
    "objectPosition": "50% 35%",
    "width": 1122,
    "height": 1402
  },
  "category-trousers": {
    "slot": "category-trousers",
    "productsShown": [
      "sahar-straight-pants-sand"
    ],
    "path": "/images/campaign/category-trousers.webp",
    "alt": "Sand Sahar Straight Pants shown in motion with tan sandals",
    "objectPosition": "50% 55%",
    "width": 1122,
    "height": 1402
  },
  "editorial-summer-loom": {
    "slot": "editorial-summer-loom",
    "productsShown": [
      "safa-summer-set-indigo",
      "tara-everyday-shirt-oat"
    ],
    "path": "/images/campaign/editorial-summer-loom.webp",
    "alt": "Two models wearing the indigo Safa Summer Set and oat Tara Everyday Shirt on a verandah",
    "objectPosition": "50% 35%",
    "width": 1881,
    "height": 836
  }
};

export const CATEGORY_CAMPAIGN_BY_SLUG: Record<string, DemoCampaignAsset> = {
  kurtas: DEMO_CAMPAIGN_CONCEPT_ASSETS["category-kurtas"],
  sets: DEMO_CAMPAIGN_CONCEPT_ASSETS["category-sets"],
  shirts: DEMO_CAMPAIGN_CONCEPT_ASSETS["category-shirts"],
  trousers: DEMO_CAMPAIGN_CONCEPT_ASSETS["category-trousers"],
};

const PRODUCT_ASSET_BY_KEY_VIEW = new Map<string, DemoProductAsset>(
  DEMO_PRODUCT_CONCEPT_ASSETS.map((asset) => [
    `${asset.imageKey}::${asset.view}`,
    asset,
  ]),
);

const PRODUCT_ASSET_BY_KEY_POS = new Map<string, DemoProductAsset>(
  DEMO_PRODUCT_CONCEPT_ASSETS.map((asset) => [
    `${asset.imageKey}::${asset.sortPosition}`,
    asset,
  ]),
);

const PRODUCT_ASSET_BY_SVG_PATH = new Map<string, DemoProductAsset>(
  DEMO_PRODUCT_CONCEPT_ASSETS.map((asset) => [
    `/images/products/${asset.imageKey}-${asset.view}.svg`,
    asset,
  ]),
);

const PRODUCT_ASSET_BY_WEBP_PATH = new Map<string, DemoProductAsset>(
  DEMO_PRODUCT_CONCEPT_ASSETS.map((asset) => [asset.path, asset]),
);

export function findDemoProductAsset(
  imageKey: string,
  view: "front" | "detail",
): DemoProductAsset | undefined {
  return PRODUCT_ASSET_BY_KEY_VIEW.get(`${imageKey.trim().toLowerCase()}::${view}`);
}

export function findDemoProductAssetBySortPosition(
  imageKey: string,
  sortPosition: number,
): DemoProductAsset | undefined {
  return PRODUCT_ASSET_BY_KEY_POS.get(
    `${imageKey.trim().toLowerCase()}::${sortPosition}`,
  );
}

export function findDemoProductAssetByLegacySvgPath(
  path: string,
): DemoProductAsset | undefined {
  return PRODUCT_ASSET_BY_SVG_PATH.get(path.trim());
}

export function findDemoProductAssetByPath(
  path: string,
): DemoProductAsset | undefined {
  return PRODUCT_ASSET_BY_WEBP_PATH.get(path.trim());
}

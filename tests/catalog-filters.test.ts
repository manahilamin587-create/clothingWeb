import { describe, expect, it } from "vitest";
import {
  filterAndSortCatalog,
  type CatalogProduct,
} from "@/lib/catalog";

const SAMPLE_PRODUCTS: CatalogProduct[] = [
  {
    id: "prod-1",
    slug: "noor-cotton-kurta",
    name: "Noor Cotton Kurta",
    description: "Straight cut with side slits and a band collar.",
    fabric: "Cotton",
    status: "published",
    isFeatured: true,
    cutNotes: "Straight cut",
    careNotes: "Cold wash",
    createdAt: "2026-12-30T10:00:00Z",
    category: { id: "c1", slug: "kurtas", name: "Kurtas" },
    variants: [
      { id: "v1", sku: "LP01-IND-S", color: "Indigo", size: "S", pricePkr: 3200, currency: "PKR", stock: 0, imageKey: "noor-cotton-kurta-indigo" },
      { id: "v2", sku: "LP01-IND-M", color: "Indigo", size: "M", pricePkr: 3200, currency: "PKR", stock: 5, imageKey: "noor-cotton-kurta-indigo" },
      { id: "v3", sku: "LP01-SAN-S", color: "Sand", size: "S", pricePkr: 3200, currency: "PKR", stock: 6, imageKey: "noor-cotton-kurta-sand" },
    ],
    images: [],
    minPricePkr: 3200,
    maxPricePkr: 3200,
    totalStock: 11,
    colors: ["Indigo", "Sand"],
    sizes: ["S", "M"],
    coverImage: { path: "/images/products/noor-cotton-kurta-indigo-front.svg", alt: "Noor" },
  },
  {
    id: "prod-2",
    slug: "safa-summer-set",
    name: "Safa Summer Set",
    description: "Short tunic paired with cropped trousers.",
    fabric: "Lawn",
    status: "published",
    isFeatured: true,
    cutNotes: "Relaxed",
    careNotes: "Hand wash",
    createdAt: "2026-12-31T10:00:00Z",
    category: { id: "c2", slug: "sets", name: "Sets" },
    variants: [
      { id: "v4", sku: "LP07-IND-S", color: "Indigo", size: "S", pricePkr: 6500, currency: "PKR", stock: 11, imageKey: "safa-summer-set-indigo" },
    ],
    images: [],
    minPricePkr: 6500,
    maxPricePkr: 6500,
    totalStock: 11,
    colors: ["Indigo"],
    sizes: ["S"],
    coverImage: { path: "/images/products/safa-summer-set-indigo-front.svg", alt: "Safa" },
  },
];

describe("Task 2.4 variant-level combined filter engine", () => {
  it("matches color, size, and inStock on the SAME variant (excludes Noor for in-stock Indigo S, includes for Indigo M)", () => {
    const indigoSInStock = filterAndSortCatalog(SAMPLE_PRODUCTS, {
      color: "Indigo",
      size: "S",
      inStock: true,
    });
    expect(indigoSInStock.items.map((p) => p.slug)).toEqual(["safa-summer-set"]);

    const indigoMInStock = filterAndSortCatalog(SAMPLE_PRODUCTS, {
      color: "Indigo",
      size: "M",
      inStock: true,
    });
    expect(indigoMInStock.items.map((p) => p.slug)).toEqual(["noor-cotton-kurta"]);
  });

  it("searches style name, fabric, and category case-insensitively", () => {
    expect(
      filterAndSortCatalog(SAMPLE_PRODUCTS, { q: "  NOOR " }).items.map(
        (p) => p.slug,
      ),
    ).toEqual(["noor-cotton-kurta"]);

    expect(
      filterAndSortCatalog(SAMPLE_PRODUCTS, { q: "lawn" }).items.map(
        (p) => p.slug,
      ),
    ).toEqual(["safa-summer-set"]);
  });
});

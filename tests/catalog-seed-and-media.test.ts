import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseAndValidateCatalogCsv } from "@/lib/catalog-csv";
import {
  DEMO_CAMPAIGN_CONCEPT_ASSETS,
  DEMO_CONCEPT_USAGE,
  DEMO_PRODUCT_CONCEPT_ASSETS,
  findDemoProductAsset,
} from "@/lib/demo-assets";
import {
  buildLocalMediaPair,
  FALLBACK_PRODUCT_IMAGE_PATH,
  PRODUCT_IMAGE_HEIGHT,
  PRODUCT_IMAGE_WIDTH,
  resolveProductImageRecord,
  resolveSafeMediaPath,
} from "@/lib/media";

const HEADER =
  "slug,name,category,description,fabric,color,size,sku,price_pkr,currency,stock,image_key,status";

describe("Catalog CSV parser & validator", () => {
  it("parses Loom-Products.csv into 4 categories, 24 styles, 144 SKUs, and 48 color image keys", () => {
    const csv = fs.readFileSync(
      path.resolve(process.cwd(), "Loom-Products.csv"),
      "utf8",
    );
    const catalog = parseAndValidateCatalogCsv(csv);

    expect(catalog.categories).toHaveLength(4);
    expect(catalog.products).toHaveLength(24);
    expect(catalog.variants).toHaveLength(144);
    expect(catalog.imageSpecs).toHaveLength(48);

    const published = catalog.products.filter((p) => p.status === "published");
    const drafts = catalog.products.filter((p) => p.status === "draft");
    expect(published).toHaveLength(23);
    expect(drafts.map((d) => d.slug)).toEqual(["rida-summer-pants"]);
  });

  it("rejects conflicting names or statuses on the same slug before commit", () => {
    const conflictingCsv = [
      HEADER,
      "noor-cotton-kurta,Noor Cotton Kurta,Kurtas,Desc,Cotton,Indigo,S,LP01-IND-S,3200,PKR,5,noor-indigo,published",
      "noor-cotton-kurta,Different Name,Kurtas,Desc,Cotton,Indigo,M,LP01-IND-M,3200,PKR,5,noor-indigo,draft",
    ].join("\n");

    expect(() => parseAndValidateCatalogCsv(conflictingCsv)).toThrow(
      /conflicting name[\s\S]*conflicting status/,
    );
  });

  it("rejects duplicate SKUs and negative stock", () => {
    const badCsv = [
      HEADER,
      "noor-cotton-kurta,Noor Cotton Kurta,Kurtas,Desc,Cotton,Indigo,S,LP01-IND-S,3200,PKR,-1,noor-indigo,published",
      "noor-cotton-kurta,Noor Cotton Kurta,Kurtas,Desc,Cotton,Indigo,M,LP01-IND-S,3200,PKR,3,noor-indigo,published",
    ].join("\n");

    expect(() => parseAndValidateCatalogCsv(badCsv)).toThrow(
      /non-negative integer[\s\S]*duplicate SKU/,
    );
  });
});

describe("Local product and campaign media resolution", () => {
  it("resolves all 46 published colourways to 92 concept WebPs while keeping the 2 draft colourways private on SVGs", () => {
    const csv = fs.readFileSync(
      path.resolve(process.cwd(), "Loom-Products.csv"),
      "utf8",
    );
    const catalog = parseAndValidateCatalogCsv(csv);
    const publicDir = path.resolve(process.cwd(), "public");
    const draftSlugs = new Set(
      catalog.products.filter((p) => p.status !== "published").map((p) => p.slug),
    );

    expect(
      fs.existsSync(path.join(publicDir, FALLBACK_PRODUCT_IMAGE_PATH)),
    ).toBe(true);

    let mappedWebpCount = 0;
    let draftSvgCount = 0;

    for (const spec of catalog.imageSpecs) {
      const [front, detail] = buildLocalMediaPair({
        imageKey: spec.imageKey,
        productName: spec.productName,
        color: spec.color,
        fabric: spec.fabric,
      });

      const mappedFront = findDemoProductAsset(spec.imageKey, "front");
      const mappedDetail = findDemoProductAsset(spec.imageKey, "detail");

      if (draftSlugs.has(spec.productSlug)) {
        // Unpublished draft assets must remain private and never be published to public/
        expect(mappedFront).toBeUndefined();
        expect(mappedDetail).toBeUndefined();
        expect(front.path.endsWith(".svg")).toBe(true);
        expect(detail.path.endsWith(".svg")).toBe(true);
        expect(
          fs.existsSync(
            path.join(publicDir, `/images/products/${spec.imageKey}-front.webp`),
          ),
        ).toBe(false);
        draftSvgCount += 2;
      } else {
        expect(mappedFront).toBeDefined();
        expect(mappedDetail).toBeDefined();
        expect(front.path).toBe(mappedFront!.path);
        expect(front.width).toBe(mappedFront!.width);
        expect(front.height).toBe(mappedFront!.height);
        expect(front.alt).toBe(mappedFront!.alt);
        expect(front.usageRights).toBe(DEMO_CONCEPT_USAGE);

        expect(detail.path).toBe(mappedDetail!.path);
        expect(detail.width).toBe(mappedDetail!.width);
        expect(detail.height).toBe(mappedDetail!.height);
        expect(detail.alt).toBe(mappedDetail!.alt);
        expect(detail.usageRights).toBe(DEMO_CONCEPT_USAGE);
        mappedWebpCount += 2;
      }

      expect(front.sortPosition).toBe(0);
      expect(detail.sortPosition).toBe(1);
      expect(fs.existsSync(path.join(publicDir, front.path))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, detail.path))).toBe(true);
    }

    expect(mappedWebpCount).toBe(DEMO_PRODUCT_CONCEPT_ASSETS.length);
    expect(mappedWebpCount).toBe(92);
    expect(draftSvgCount).toBe(4);
  });

  it("verifies all 6 campaign WebP assets exist on disk", () => {
    const publicDir = path.resolve(process.cwd(), "public");
    for (const asset of Object.values(DEMO_CAMPAIGN_CONCEPT_ASSETS)) {
      expect(fs.existsSync(path.join(publicDir, asset.path))).toBe(true);
    }
  });

  it("upgrades legacy mapped demo SVG rows to WebP while preserving custom uploads and draft assets", () => {
    const upgradedFeatured = resolveProductImageRecord({
      imageKey: "noor-cotton-kurta-indigo",
      sortPosition: 0,
      path: "/images/products/noor-cotton-kurta-indigo-front.svg",
      alt: "Legacy alt",
      width: 800,
      height: 1000,
    });
    expect(upgradedFeatured.path).toBe(
      "/images/products/noor-cotton-kurta-indigo-front.webp",
    );
    expect(upgradedFeatured.width).toBe(1122);
    expect(upgradedFeatured.height).toBe(1402);

    const upgradedCatalog = resolveProductImageRecord({
      imageKey: "mehr-lawn-kurta-rose",
      sortPosition: 1,
      path: "/images/products/mehr-lawn-kurta-rose-detail.svg",
      alt: "Legacy alt",
      width: 800,
      height: 1000,
    });
    expect(upgradedCatalog.path).toBe(
      "/images/products/mehr-lawn-kurta-rose-detail.webp",
    );
    expect(upgradedCatalog.width).toBe(800);
    expect(upgradedCatalog.height).toBe(1000);
    expect(upgradedCatalog.alt).toContain("Mehr Lawn Kurta in Rose");

    // Genuine custom non-SVG uploaded asset stays untouched
    const customUpload = resolveProductImageRecord({
      imageKey: "noor-cotton-kurta-indigo",
      sortPosition: 0,
      path: "/images/products/custom-merchant-photo-01.webp",
      alt: "Merchant studio photograph",
      width: 1200,
      height: 1500,
      usageRights: "Owned studio photography",
    });
    expect(customUpload.path).toBe("/images/products/custom-merchant-photo-01.webp");
    expect(customUpload.alt).toBe("Merchant studio photograph");
    expect(customUpload.width).toBe(1200);
    expect(customUpload.usageRights).toBe("Owned studio photography");

    // Unpublished draft remains SVG
    const draftAsset = resolveProductImageRecord({
      imageKey: "rida-summer-pants-indigo",
      sortPosition: 0,
      path: "/images/products/rida-summer-pants-indigo-front.svg",
      alt: "Rida Summer Pants in Indigo — front view",
      width: 800,
      height: 1000,
    });
    expect(draftAsset.path).toBe(
      "/images/products/rida-summer-pants-indigo-front.svg",
    );
  });

  it("falls back safely for missing or invalid image paths", () => {
    expect(resolveSafeMediaPath(null)).toBe(FALLBACK_PRODUCT_IMAGE_PATH);
    expect(resolveSafeMediaPath("https://untrusted.example/x.png")).toBe(
      FALLBACK_PRODUCT_IMAGE_PATH,
    );
    const [front] = buildLocalMediaPair({
      imageKey: "../bad/key",
      productName: "Test",
      color: "Ink",
      fabric: "Cotton",
    });
    expect(front.path).toBe(FALLBACK_PRODUCT_IMAGE_PATH);
    expect(front.width).toBe(PRODUCT_IMAGE_WIDTH);
    expect(front.height).toBe(PRODUCT_IMAGE_HEIGHT);
  });
});

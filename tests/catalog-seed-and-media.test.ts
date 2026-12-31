import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseAndValidateCatalogCsv } from "@/lib/catalog-csv";
import {
  buildLocalMediaPair,
  FALLBACK_PRODUCT_IMAGE_PATH,
  PRODUCT_IMAGE_HEIGHT,
  PRODUCT_IMAGE_WIDTH,
  resolveSafeMediaPath,
} from "@/lib/media";

const HEADER =
  "slug,name,category,description,fabric,color,size,sku,price_pkr,currency,stock,image_key,status";

describe("Task 1.7 CSV parser & validator", () => {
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

describe("Task 1.8 local product media resolution", () => {
  it("resolves all 48 CSV color keys to existing front and detail SVG files with fixed 800x1000 dimensions", () => {
    const csv = fs.readFileSync(
      path.resolve(process.cwd(), "Loom-Products.csv"),
      "utf8",
    );
    const catalog = parseAndValidateCatalogCsv(csv);
    const publicDir = path.resolve(process.cwd(), "public");

    expect(
      fs.existsSync(path.join(publicDir, FALLBACK_PRODUCT_IMAGE_PATH)),
    ).toBe(true);

    for (const spec of catalog.imageSpecs) {
      const [front, detail] = buildLocalMediaPair({
        imageKey: spec.imageKey,
        productName: spec.productName,
        color: spec.color,
        fabric: spec.fabric,
      });

      expect(front.width).toBe(PRODUCT_IMAGE_WIDTH);
      expect(front.height).toBe(PRODUCT_IMAGE_HEIGHT);
      expect(front.sortPosition).toBe(0);
      expect(detail.sortPosition).toBe(1);
      expect(fs.existsSync(path.join(publicDir, front.path))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, detail.path))).toBe(true);
    }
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

import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("Loom & Petal repository smoke check", () => {
  it("loads Loom-Products.csv with the expected 24 styles and 144 SKUs", () => {
    const csvPath = path.resolve(process.cwd(), "Loom-Products.csv");
    const raw = fs.readFileSync(csvPath, "utf8").trim();
    const lines = raw.split(/\r?\n/);

    expect(lines[0]).toBe(
      "slug,name,category,description,fabric,color,size,sku,price_pkr,currency,stock,image_key,status",
    );

    const rows = lines.slice(1).map((line) => {
      const [
        slug,
        name,
        category,
        description,
        fabric,
        color,
        size,
        sku,
        price_pkr,
        currency,
        stock,
        image_key,
        status,
      ] = line.split(",");

      return {
        slug,
        name,
        category,
        description,
        fabric,
        color,
        size,
        sku,
        pricePkr: Number(price_pkr),
        currency,
        stock: Number(stock),
        imageKey: image_key,
        status,
      };
    });

    const uniqueSlugs = new Set(rows.map((r) => r.slug));
    const uniqueSkus = new Set(rows.map((r) => r.sku));
    const publishedSlugs = new Set(
      rows.filter((r) => r.status === "published").map((r) => r.slug),
    );
    const draftSlugs = new Set(
      rows.filter((r) => r.status === "draft").map((r) => r.slug),
    );
    const uniqueImageKeys = new Set(rows.map((r) => r.imageKey));

    expect(rows).toHaveLength(144);
    expect(uniqueSlugs.size).toBe(24);
    expect(uniqueSkus.size).toBe(144);
    expect(publishedSlugs.size).toBe(23);
    expect(draftSlugs).toEqual(new Set(["rida-summer-pants"]));
    expect(uniqueImageKeys.size).toBe(48);

    for (const row of rows) {
      expect(Number.isInteger(row.pricePkr) && row.pricePkr > 0).toBe(true);
      expect(Number.isInteger(row.stock) && row.stock >= 0).toBe(true);
      expect(row.currency).toBe("PKR");
    }

    const ziaStock = rows
      .filter((r) => r.slug === "zia-pleated-pants")
      .reduce((sum, r) => sum + r.stock, 0);
    expect(ziaStock).toBe(0);
  });
});

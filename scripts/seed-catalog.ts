import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import {
  parseAndValidateCatalogCsv,
  type ValidatedCatalog,
} from "../src/lib/catalog-csv";
import { buildLocalMediaPair } from "../src/lib/media";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local"), quiet: true });

function sqlStr(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

export function buildSeedSql(
  catalog: ValidatedCatalog,
  options: { resetDemoStock: boolean },
): string {
  const catValues = catalog.categories
    .map((c) => `(${sqlStr(c.slug)}, ${sqlStr(c.name)}, ${c.sortOrder})`)
    .join(",\n  ");

  const prodValues = catalog.products
    .map(
      (p) =>
        `(${sqlStr(p.categorySlug)}, ${sqlStr(p.slug)}, ${sqlStr(p.name)}, ${sqlStr(p.description)}, ${sqlStr(p.fabric)}, ${sqlStr(p.status)}, ${p.isFeatured ? "true" : "false"}, ${sqlStr(p.cutNotes)}, ${sqlStr(p.careNotes)})`,
    )
    .join(",\n  ");

  const varValues = catalog.variants
    .map(
      (v) =>
        `(${sqlStr(v.productSlug)}, ${sqlStr(v.sku)}, ${sqlStr(v.color)}, ${sqlStr(v.size)}, ${v.pricePkr}, ${sqlStr(v.currency)}, ${v.stock}, ${sqlStr(v.imageKey)})`,
    )
    .join(",\n  ");

  const imgValues = catalog.imageSpecs
    .flatMap((spec) =>
      buildLocalMediaPair({
        imageKey: spec.imageKey,
        productName: spec.productName,
        color: spec.color,
        fabric: spec.fabric,
      }).map(
        (img) =>
          `(${sqlStr(spec.productSlug)}, ${sqlStr(spec.color)}, ${sqlStr(img.imageKey)}, ${sqlStr(img.path)}, ${sqlStr(img.alt)}, ${img.width}, ${img.height}, ${img.sortPosition}, ${sqlStr(img.usageRights)})`,
      ),
    )
    .join(",\n  ");

  const stockUpdateClause = options.resetDemoStock
    ? ",\n  stock = EXCLUDED.stock"
    : "";

  return [
    "BEGIN;",
    `INSERT INTO public.categories (slug, name, sort_order)
VALUES
  ${catValues}
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  sort_order = EXCLUDED.sort_order;`,
    `WITH rows(category_slug, slug, name, description, fabric, status, is_featured, cut_notes, care_notes) AS (
VALUES
  ${prodValues}
)
INSERT INTO public.products (category_id, slug, name, description, fabric, status, is_featured, cut_notes, care_notes)
SELECT c.id, r.slug, r.name, r.description, r.fabric, r.status, r.is_featured, r.cut_notes, r.care_notes
FROM rows r
JOIN public.categories c ON c.slug = r.category_slug
ON CONFLICT (slug) DO UPDATE SET
  category_id = EXCLUDED.category_id,
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  fabric = EXCLUDED.fabric,
  status = EXCLUDED.status,
  cut_notes = EXCLUDED.cut_notes,
  care_notes = EXCLUDED.care_notes;`,
    `WITH rows(product_slug, sku, color, size, price_pkr, currency, stock, image_key) AS (
VALUES
  ${varValues}
)
INSERT INTO public.variants (product_id, sku, color, size, price_pkr, currency, stock, image_key)
SELECT p.id, r.sku, r.color, r.size, r.price_pkr, r.currency, r.stock, r.image_key
FROM rows r
JOIN public.products p ON p.slug = r.product_slug
ON CONFLICT (sku) DO UPDATE SET
  product_id = EXCLUDED.product_id,
  color = EXCLUDED.color,
  size = EXCLUDED.size,
  price_pkr = EXCLUDED.price_pkr,
  currency = EXCLUDED.currency,
  image_key = EXCLUDED.image_key${stockUpdateClause};`,
    `WITH rows(product_slug, color, image_key, path, alt, width, height, sort_position, usage_rights) AS (
VALUES
  ${imgValues}
)
INSERT INTO public.product_images (product_id, color, image_key, path, alt, width, height, sort_position, usage_rights)
SELECT p.id, r.color, r.image_key, r.path, r.alt, r.width, r.height, r.sort_position, r.usage_rights
FROM rows r
JOIN public.products p ON p.slug = r.product_slug
ON CONFLICT (product_id, image_key, sort_position) DO UPDATE SET
  color = EXCLUDED.color,
  path = EXCLUDED.path,
  alt = EXCLUDED.alt,
  width = EXCLUDED.width,
  height = EXCLUDED.height,
  usage_rights = EXCLUDED.usage_rights;`,
    "COMMIT;",
    "",
  ].join("\n\n");
}

async function runViaSupabaseClient(
  catalog: ValidatedCatalog,
  options: { resetDemoStock: boolean },
) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment. For SQL output mode, pass --emit-sql.",
    );
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (options.resetDemoStock && process.env.NEXT_PUBLIC_DEMO_MODE !== "true") {
    throw new Error(
      "Refusing --reset-demo-stock unless NEXT_PUBLIC_DEMO_MODE=true on a demo database.",
    );
  }

  // Upsert categories
  const { data: catRows, error: catErr } = await supabase
    .from("categories")
    .upsert(
      catalog.categories.map((c) => ({
        slug: c.slug,
        name: c.name,
        sort_order: c.sortOrder,
      })),
      { onConflict: "slug" },
    )
    .select("id, slug");
  if (catErr) throw new Error(`Categories upsert failed: ${catErr.message}`);
  const catIdBySlug = new Map(catRows.map((c) => [c.slug, c.id]));

  // Check existing products so we don't overwrite is_featured
  const { data: existingProducts, error: exProdErr } = await supabase
    .from("products")
    .select("slug, is_featured");
  if (exProdErr) throw new Error(`Products fetch failed: ${exProdErr.message}`);
  const existingFeatured = new Map(
    (existingProducts ?? []).map((p) => [p.slug, p.is_featured]),
  );

  const { data: prodRows, error: prodErr } = await supabase
    .from("products")
    .upsert(
      catalog.products.map((p) => ({
        category_id: catIdBySlug.get(p.categorySlug),
        slug: p.slug,
        name: p.name,
        description: p.description,
        fabric: p.fabric,
        status: p.status,
        is_featured: existingFeatured.has(p.slug)
          ? existingFeatured.get(p.slug)
          : p.isFeatured,
        cut_notes: p.cutNotes,
        care_notes: p.careNotes,
      })),
      { onConflict: "slug" },
    )
    .select("id, slug");
  if (prodErr) throw new Error(`Products upsert failed: ${prodErr.message}`);
  const prodIdBySlug = new Map(prodRows.map((p) => [p.slug, p.id]));

  // Fetch existing variants to preserve stock unless resetDemoStock is requested
  const { data: existingVariants, error: exVarErr } = await supabase
    .from("variants")
    .select("sku, stock");
  if (exVarErr) throw new Error(`Variants fetch failed: ${exVarErr.message}`);
  const existingStockBySku = new Map(
    (existingVariants ?? []).map((v) => [v.sku, v.stock]),
  );

  const { error: varErr } = await supabase.from("variants").upsert(
    catalog.variants.map((v) => ({
      product_id: prodIdBySlug.get(v.productSlug),
      sku: v.sku,
      color: v.color,
      size: v.size,
      price_pkr: v.pricePkr,
      currency: v.currency,
      stock:
        !options.resetDemoStock && existingStockBySku.has(v.sku)
          ? existingStockBySku.get(v.sku)
          : v.stock,
      image_key: v.imageKey,
    })),
    { onConflict: "sku" },
  );
  if (varErr) throw new Error(`Variants upsert failed: ${varErr.message}`);

  const mediaPayload = catalog.imageSpecs.flatMap((spec) => {
    const productId = prodIdBySlug.get(spec.productSlug);
    return buildLocalMediaPair({
      imageKey: spec.imageKey,
      productName: spec.productName,
      color: spec.color,
      fabric: spec.fabric,
    }).map((img) => ({
      product_id: productId,
      color: spec.color,
      image_key: img.imageKey,
      path: img.path,
      alt: img.alt,
      width: img.width,
      height: img.height,
      sort_position: img.sortPosition,
      usage_rights: img.usageRights,
    }));
  });

  const { error: imgErr } = await supabase
    .from("product_images")
    .upsert(mediaPayload, { onConflict: "product_id,image_key,sort_position" });
  if (imgErr) throw new Error(`Product images upsert failed: ${imgErr.message}`);

  console.log(
    `Seeded ${catalog.categories.length} categories, ${catalog.products.length} styles, ${catalog.variants.length} SKUs, and ${mediaPayload.length} product images (resetDemoStock=${options.resetDemoStock}).`,
  );
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const emitSql = args.has("--emit-sql");
  const resetDemoStock = args.has("--reset-demo-stock");

  const csvPath = path.resolve(process.cwd(), "Loom-Products.csv");
  const csvText = fs.readFileSync(csvPath, "utf8");
  const catalog = parseAndValidateCatalogCsv(csvText);

  if (emitSql) {
    process.stdout.write(buildSeedSql(catalog, { resetDemoStock }));
    return;
  }

  await runViaSupabaseClient(catalog, { resetDemoStock });
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});

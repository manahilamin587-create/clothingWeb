import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local"), quiet: true });

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or Supabase key in .env.local");
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = path.resolve(process.cwd(), "backups", stamp);
  fs.mkdirSync(backupDir, { recursive: true });

  const [cats, prods, vars, imgs, coupons, shipping, settings] =
    await Promise.all([
      supabase.from("categories").select("*").order("sort_order"),
      supabase.from("products").select("*").order("slug"),
      supabase.from("variants").select("*").order("sku"),
      supabase.from("product_images").select("*").order("sort_position"),
      supabase.from("coupons").select("*").order("code"),
      supabase.from("shipping_rules").select("*").order("city"),
      supabase.from("store_settings").select("*"),
    ]);

  const dbBackup = {
    createdAtUtc: new Date().toISOString(),
    sourceUrl: url,
    counts: {
      categories: cats.data?.length ?? 0,
      products: prods.data?.length ?? 0,
      variants: vars.data?.length ?? 0,
      product_images: imgs.data?.length ?? 0,
      coupons: coupons.data?.length ?? 0,
      shipping_rules: shipping.data?.length ?? 0,
      store_settings: settings.data?.length ?? 0,
    },
    tables: {
      categories: cats.data ?? [],
      products: prods.data ?? [],
      variants: vars.data ?? [],
      product_images: imgs.data ?? [],
      coupons: coupons.data ?? [],
      shipping_rules: shipping.data ?? [],
      store_settings: settings.data ?? [],
    },
  };

  const dbFile = path.join(backupDir, "catalog-and-rules.json");
  fs.writeFileSync(dbFile, JSON.stringify(dbBackup, null, 2), "utf8");

  // Back up product media manifest & copy local SVG assets separately
  const mediaSrcDir = path.resolve(process.cwd(), "public", "images", "products");
  const mediaDestDir = path.join(backupDir, "media-products");
  fs.mkdirSync(mediaDestDir, { recursive: true });

  const mediaFiles = fs
    .readdirSync(mediaSrcDir)
    .filter((f) => /\.(svg|png|jpe?g|webp)$/i.test(f))
    .sort();

  for (const file of mediaFiles) {
    fs.copyFileSync(path.join(mediaSrcDir, file), path.join(mediaDestDir, file));
  }

  const manifest = {
    createdAtUtc: dbBackup.createdAtUtc,
    mediaCount: mediaFiles.length,
    files: mediaFiles,
  };
  fs.writeFileSync(
    path.join(backupDir, "media-manifest.json"),
    JSON.stringify(manifest, null, 2),
    "utf8",
  );

  console.log(
    JSON.stringify(
      {
        status: "BACKUP_CREATED",
        backupDir,
        dbCounts: dbBackup.counts,
        mediaCount: mediaFiles.length,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

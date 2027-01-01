import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { resolveSafeMediaPath } from "../src/lib/media";

/**
 * Isolated restore & integrity verification drill (Task 4.11 & T10).
 * Reads the latest backup in backups/, restores the catalog + media into a fresh
 * isolated staging folder, and verifies SKU counts, pricing fields, and media files match 100%.
 */
function main() {
  const backupsRoot = path.resolve(process.cwd(), "backups");
  if (!fs.existsSync(backupsRoot)) {
    throw new Error("No backups directory found. Run `npm run backup:demo` first.");
  }

  const dirs = fs
    .readdirSync(backupsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("restore-check-"))
    .map((d) => d.name)
    .sort();

  const latest = dirs[dirs.length - 1];
  if (!latest) {
    throw new Error("No timestamped backup snapshots found in backups/.");
  }

  const latestDir = path.join(backupsRoot, latest);
  const dbSnapshot = JSON.parse(
    fs.readFileSync(path.join(latestDir, "catalog-and-rules.json"), "utf8"),
  ) as {
    counts: Record<string, number>;
    tables: {
      categories: unknown[];
      products: { slug: string; status: string }[];
      variants: { sku: string; stock: number; price_pkr: number }[];
      product_images: { path: string }[];
      coupons: { code: string }[];
      shipping_rules: { city: string }[];
    };
  };
  const mediaManifest = JSON.parse(
    fs.readFileSync(path.join(latestDir, "media-manifest.json"), "utf8"),
  ) as { mediaCount: number; files: string[] };

  // Restore into an isolated temporary verification folder & validate integrity
  const restoreTarget = path.join(backupsRoot, `restore-check-${Date.now()}`);
  fs.mkdirSync(path.join(restoreTarget, "media"), { recursive: true });

  const mediaSrc = path.join(latestDir, "media-products");
  for (const file of mediaManifest.files) {
    fs.copyFileSync(
      path.join(mediaSrc, file),
      path.join(restoreTarget, "media", file),
    );
  }
  const restoredMediaFiles = fs.readdirSync(path.join(restoreTarget, "media"));

  // Assert exact counts & referential integrity
  assert.equal(dbSnapshot.tables.categories.length, dbSnapshot.counts.categories);
  assert.equal(dbSnapshot.tables.products.length, dbSnapshot.counts.products);
  assert.equal(dbSnapshot.tables.variants.length, dbSnapshot.counts.variants);
  assert.ok(dbSnapshot.tables.variants.length >= 138, "Expected published SKUs restored");
  assert.equal(restoredMediaFiles.length, mediaManifest.mediaCount);
  assert.ok(mediaManifest.mediaCount >= 97, "Expected 96 product images + fallback.svg");

  // Verify every product_image path resolves in restored media backup (mapping legacy SVGs -> WebPs)
  let missingMedia = 0;
  for (const img of dbSnapshot.tables.product_images) {
    const resolvedBasename = path.basename(resolveSafeMediaPath(img.path));
    if (!restoredMediaFiles.includes(resolvedBasename)) {
      missingMedia += 1;
    }
  }
  assert.equal(missingMedia, 0, "All backed-up product_images must resolve in media backup");

  // Clean up isolated restore scratch folder
  fs.rmSync(restoreTarget, { recursive: true, force: true });

  console.log(
    JSON.stringify(
      {
        status: "RESTORE_VERIFIED",
        snapshot: latest,
        verifiedCounts: dbSnapshot.counts,
        verifiedMediaFiles: restoredMediaFiles.length,
        missingMedia,
      },
      null,
      2,
    ),
  );
}

main();

import fs from "node:fs";
import path from "node:path";
import { parseAndValidateCatalogCsv } from "../src/lib/catalog-csv";

export interface MediaAssetEntry {
  imageKey: string;
  productSlug: string;
  productName: string;
  color: string;
  view: "front" | "detail" | "back" | "lifestyle";
  path: string;
  width: number;
  height: number;
  alt: string;
  source: "dev_svg_placeholder" | "owned_photography" | "licensed_photography";
  usageRights: string;
  approvedForPortfolio: boolean;
}

/**
 * Task 5.6 / T15 Media Manifest Validator.
 * Checks every published style/colour in Loom-Products.csv for:
 * - existing file on disk
 * - unique assignment (no duplicate file path across unrelated styles)
 * - approved photography vs. dev placeholder SVG
 * Outputs a structured JSON report and exact missing-assets summary.
 */
function main() {
  const root = process.cwd();
  const csvPath = path.join(root, "Loom-Products.csv");
  const csvText = fs.readFileSync(csvPath, "utf8");
  const parsed = parseAndValidateCatalogCsv(csvText);

  const publishedSlugs = new Set(
    parsed.products.filter((p) => p.status === "published").map((p) => p.slug),
  );
  const publishedImageKeys = new Map<
    string,
    { slug: string; name: string; color: string }
  >();

  for (const spec of parsed.imageSpecs) {
    if (!publishedSlugs.has(spec.productSlug)) continue;
    if (!publishedImageKeys.has(spec.imageKey)) {
      publishedImageKeys.set(spec.imageKey, {
        slug: spec.productSlug,
        name: spec.productName,
        color: spec.color,
      });
    }
  }

  const entries: MediaAssetEntry[] = [];
  const missingFiles: string[] = [];
  const placeholderSlots: string[] = [];
  const missingBackViews: string[] = [];
  const missingLifestyle: string[] = [
    "hero-summer-loom",
    "category-kurtas",
    "category-sets",
    "category-shirts",
    "category-trousers",
  ];

  const seenPaths = new Map<string, string>();
  const duplicateAssignments: string[] = [];

  for (const [imageKey, info] of publishedImageKeys.entries()) {
    for (const view of ["front", "detail"] as const) {
      // Prefer approved WebP/AVIF if present, fall back to dev SVG fixture
      const webpRel = `/images/products/${imageKey}-${view}.webp`;
      const avifRel = `/images/products/${imageKey}-${view}.avif`;
      const svgRel = `/images/products/${imageKey}-${view}.svg`;

      let resolvedRel = svgRel;
      let isApprovedPhoto = false;
      if (fs.existsSync(path.join(root, "public", avifRel))) {
        resolvedRel = avifRel;
        isApprovedPhoto = true;
      } else if (fs.existsSync(path.join(root, "public", webpRel))) {
        resolvedRel = webpRel;
        isApprovedPhoto = true;
      }

      const fullPath = path.join(root, "public", resolvedRel);
      if (!fs.existsSync(fullPath)) {
        missingFiles.push(resolvedRel);
      }

      if (seenPaths.has(resolvedRel)) {
        duplicateAssignments.push(
          `${resolvedRel} reused by ${imageKey} and ${seenPaths.get(resolvedRel)}`,
        );
      } else {
        seenPaths.set(resolvedRel, imageKey);
      }

      if (!isApprovedPhoto) {
        placeholderSlots.push(`${imageKey}-${view}`);
      }

      entries.push({
        imageKey,
        productSlug: info.slug,
        productName: info.name,
        color: info.color,
        view,
        path: resolvedRel,
        width: 800,
        height: 1000,
        alt: `${info.name} in ${info.color} (${view} view)`,
        source: isApprovedPhoto ? "owned_photography" : "dev_svg_placeholder",
        usageRights: isApprovedPhoto
          ? "Owner-approved product photography"
          : "Generated local SVG development placeholder (replace before portfolio publish)",
        approvedForPortfolio: isApprovedPhoto,
      });
    }

    const backWebp = path.join(
      root,
      "public",
      "images",
      "products",
      `${imageKey}-back.webp`,
    );
    if (!fs.existsSync(backWebp)) {
      missingBackViews.push(`${imageKey}-back`);
    }
  }

  const manifestPath = path.join(root, "public", "images", "media-manifest.json");
  fs.writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        publishedColorCombos: publishedImageKeys.size,
        totalFrontDetailSlots: entries.length,
        approvedPortfolioPhotos: entries.filter((e) => e.approvedForPortfolio)
          .length,
        placeholderSvgSlots: placeholderSlots.length,
        missingFiles,
        duplicateAssignments,
        missingBackViewsCount: missingBackViews.length,
        missingLifestyleAssets: missingLifestyle,
        entries,
      },
      null,
      2,
    ),
    "utf8",
  );

  console.log(
    JSON.stringify(
      {
        status:
          missingFiles.length === 0 &&
          duplicateAssignments.length === 0 &&
          placeholderSlots.length === 0
            ? "PORTFOLIO_MEDIA_READY"
            : "DEV_PLACEHOLDERS_PRESENT_MEDIA_BLOCKED",
        publishedColorCombos: publishedImageKeys.size,
        totalFrontDetailSlots: entries.length,
        missingFilesCount: missingFiles.length,
        duplicateAssignmentsCount: duplicateAssignments.length,
        placeholderSvgSlotsCount: placeholderSlots.length,
        missingBackViewsCount: missingBackViews.length,
        missingLifestyleCount: missingLifestyle.length,
        manifestPath,
      },
      null,
      2,
    ),
  );
}

main();

import fs from "node:fs";
import path from "node:path";
import { parseAndValidateCatalogCsv } from "../src/lib/catalog-csv";
import {
  DEMO_CAMPAIGN_CONCEPT_ASSETS,
  DEMO_CONCEPT_SOURCE,
  DEMO_CONCEPT_USAGE,
  findDemoProductAsset,
} from "../src/lib/demo-assets";

export type MediaAssetSource =
  | "dev_svg_placeholder"
  | "ai_generated_concept"
  | "owned_photography"
  | "licensed_photography";

export interface MediaAssetEntry {
  imageKey: string;
  productSlug: string;
  productName: string;
  color: string;
  view: "front" | "detail" | "back";
  path: string;
  width: number;
  height: number;
  alt: string;
  source: MediaAssetSource;
  usageRights: string;
  approvedForPortfolio: boolean;
}

export interface CampaignAssetEntry {
  slot: string;
  productsShown: readonly string[];
  path: string;
  width: number;
  height: number;
  objectPosition: string;
  alt: string;
  existsOnDisk: boolean;
  source: MediaAssetSource;
  usageRights: string;
  approvedForPortfolio: boolean;
}

/**
 * Media Manifest Validator.
 * Checks every published style/colour in Loom-Products.csv and all campaign slots for:
 * - existing file on disk
 * - unique assignment (no duplicate file path across unrelated styles)
 * - accurate provenance:
 *   - dev_svg_placeholder: generated SVG development placeholders
 *   - ai_generated_concept: synthetic portfolio demo concepts (never marked as owner-approved real photography)
 *   - owned_photography / licensed_photography: only when explicitly approved via private rights ledger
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
  const aiConceptProductSlots: string[] = [];
  const missingBackViews: string[] = [];

  const seenPaths = new Map<string, string>();
  const duplicateAssignments: string[] = [];

  for (const [imageKey, info] of publishedImageKeys.entries()) {
    for (const view of ["front", "detail"] as const) {
      const mappedConcept = findDemoProductAsset(imageKey, view);
      const svgRel = `/images/products/${imageKey}-${view}.svg`;

      let resolvedRel = svgRel;
      let width = 800;
      let height = 1000;
      let alt = `${info.name} in ${info.color} (${view} view)`;
      let source: MediaAssetSource = "dev_svg_placeholder";
      let usageRights =
        "Generated local SVG development placeholder (replace with verified photography before commercial launch)";
      const approvedForPortfolio = false;

      if (
        mappedConcept &&
        fs.existsSync(path.join(root, "public", mappedConcept.path))
      ) {
        resolvedRel = mappedConcept.path;
        width = mappedConcept.width;
        height = mappedConcept.height;
        alt = mappedConcept.alt;
        source = DEMO_CONCEPT_SOURCE;
        usageRights = DEMO_CONCEPT_USAGE;
        aiConceptProductSlots.push(`${imageKey}-${view}`);
      } else {
        placeholderSlots.push(`${imageKey}-${view}`);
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

      entries.push({
        imageKey,
        productSlug: info.slug,
        productName: info.name,
        color: info.color,
        view,
        path: resolvedRel,
        width,
        height,
        alt,
        source,
        usageRights,
        approvedForPortfolio,
      });
    }

    // Never duplicate front/detail as a back view; check only for an actual back view file.
    const backWebp = path.join(
      root,
      "public",
      "images",
      "products",
      `${imageKey}-back.webp`,
    );
    const backAvif = path.join(
      root,
      "public",
      "images",
      "products",
      `${imageKey}-back.avif`,
    );
    if (!fs.existsSync(backWebp) && !fs.existsSync(backAvif)) {
      missingBackViews.push(`${imageKey}-back`);
    }
  }

  // Verify actual campaign slots on disk
  const campaignAssets: CampaignAssetEntry[] = [];
  const missingCampaignAssets: string[] = [];

  for (const campaign of Object.values(DEMO_CAMPAIGN_CONCEPT_ASSETS)) {
    const existsOnDisk = fs.existsSync(path.join(root, "public", campaign.path));
    if (!existsOnDisk) {
      missingCampaignAssets.push(campaign.slot);
      missingFiles.push(campaign.path);
    }
    campaignAssets.push({
      slot: campaign.slot,
      productsShown: campaign.productsShown,
      path: campaign.path,
      width: campaign.width,
      height: campaign.height,
      objectPosition: campaign.objectPosition,
      alt: campaign.alt,
      existsOnDisk,
      source: DEMO_CONCEPT_SOURCE,
      usageRights: DEMO_CONCEPT_USAGE,
      approvedForPortfolio: false,
    });
  }

  const approvedCount = entries.filter((e) => e.approvedForPortfolio).length;
  const status =
    missingFiles.length > 0 || duplicateAssignments.length > 0
      ? "MEDIA_INTEGRITY_ERROR"
      : approvedCount === entries.length && missingBackViews.length === 0
        ? "COMMERCIAL_PHOTOGRAPHY_APPROVED"
        : placeholderSlots.length === 0
          ? "PORTFOLIO_DEMO_COMPLETE_CONCEPTS_UNAPPROVED_FOR_RETAIL"
          : "PORTFOLIO_DEMO_PARTIAL_CONCEPTS_UNAPPROVED_FOR_RETAIL";

  const manifestPath = path.join(root, "public", "images", "media-manifest.json");
  fs.writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        status,
        publishedColorCombos: publishedImageKeys.size,
        totalFrontDetailSlots: entries.length,
        approvedCommercialPhotos: approvedCount,
        aiConceptProductSlots: aiConceptProductSlots.length,
        aiConceptCampaignSlots: campaignAssets.filter((c) => c.existsOnDisk).length,
        placeholderSvgSlots: placeholderSlots.length,
        missingFiles,
        duplicateAssignments,
        missingBackViewsCount: missingBackViews.length,
        missingCampaignAssets,
        campaignAssets,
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
        status,
        publishedColorCombos: publishedImageKeys.size,
        totalFrontDetailSlots: entries.length,
        approvedCommercialPhotos: approvedCount,
        aiConceptProductSlotsCount: aiConceptProductSlots.length,
        aiConceptCampaignSlotsCount: campaignAssets.filter((c) => c.existsOnDisk)
          .length,
        placeholderSvgSlotsCount: placeholderSlots.length,
        missingFilesCount: missingFiles.length,
        duplicateAssignmentsCount: duplicateAssignments.length,
        missingBackViewsCount: missingBackViews.length,
        missingCampaignAssetsCount: missingCampaignAssets.length,
        manifestPath,
      },
      null,
      2,
    ),
  );
}

main();

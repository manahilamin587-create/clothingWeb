import fs from "node:fs";
import path from "node:path";
import { parseAndValidateCatalogCsv } from "../src/lib/catalog-csv";
import { PRODUCT_IMAGE_HEIGHT, PRODUCT_IMAGE_WIDTH } from "../src/lib/media";

const COLOR_SWATCH: Record<string, { bg: string; accent: string; text: string }> = {
  Indigo: { bg: "#263B59", accent: "#405D84", text: "#FAF6F0" },
  Sand: { bg: "#D6C4AB", accent: "#BBA382", text: "#1E191B" },
  Rose: { bg: "#C68F96", accent: "#A86C74", text: "#FAF6F0" },
  Sage: { bg: "#7E937B", accent: "#5E735B", text: "#FAF6F0" },
  Oat: { bg: "#E5DACB", accent: "#CBBBA6", text: "#1E191B" },
  Ink: { bg: "#232127", accent: "#3F3C46", text: "#FAF6F0" },
  Olive: { bg: "#596342", accent: "#737F58", text: "#FAF6F0" },
  Rust: { bg: "#9A4730", accent: "#B85E45", text: "#FAF6F0" },
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildSilhouetteSvg(category: string, accent: string, text: string): string {
  if (category === "Trousers") {
    return `
      <path d="M290 250 L510 250 L535 740 L435 740 L400 440 L365 740 L265 740 Z"
            fill="${accent}" stroke="${text}" stroke-opacity="0.35" stroke-width="3" />
      <line x1="290" y1="286" x2="510" y2="286" stroke="${text}" stroke-opacity="0.35" stroke-width="2" />
    `;
  }
  if (category === "Sets") {
    return `
      <path d="M310 215 L360 195 L440 195 L490 215 L555 310 L505 345 L475 295 L475 515 L325 515 L325 295 L295 345 L245 310 Z"
            fill="${accent}" stroke="${text}" stroke-opacity="0.35" stroke-width="3" />
      <path d="M325 535 L475 535 L495 765 L418 765 L400 610 L382 765 L305 765 Z"
            fill="${accent}" stroke="${text}" stroke-opacity="0.35" stroke-width="3" />
    `;
  }
  if (category === "Shirts") {
    return `
      <path d="M295 240 L355 210 L445 210 L505 240 L575 350 L515 390 L485 335 L485 650 L315 650 L315 335 L285 390 L225 350 Z"
            fill="${accent}" stroke="${text}" stroke-opacity="0.35" stroke-width="3" />
      <line x1="400" y1="240" x2="400" y2="650" stroke="${text}" stroke-opacity="0.35" stroke-width="2" />
    `;
  }
  // Kurtas
  return `
    <path d="M300 210 L358 188 L442 188 L500 210 L570 355 L515 388 L480 315 L485 745 L315 745 L320 315 L285 388 L230 355 Z"
          fill="${accent}" stroke="${text}" stroke-opacity="0.35" stroke-width="3" />
    <line x1="400" y1="215" x2="400" y2="355" stroke="${text}" stroke-opacity="0.45" stroke-width="2.5" />
  `;
}

function renderFrontSvg(spec: {
  productName: string;
  category: string;
  fabric: string;
  color: string;
  imageKey: string;
}): string {
  const palette = COLOR_SWATCH[spec.color] ?? {
    bg: "#4A1D33",
    accent: "#6B304D",
    text: "#FAF6F0",
  };

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PRODUCT_IMAGE_WIDTH} ${PRODUCT_IMAGE_HEIGHT}" width="${PRODUCT_IMAGE_WIDTH}" height="${PRODUCT_IMAGE_HEIGHT}" role="img" aria-label="${escapeXml(spec.productName)} in ${escapeXml(spec.color)} front placeholder">
  <rect width="${PRODUCT_IMAGE_WIDTH}" height="${PRODUCT_IMAGE_HEIGHT}" fill="${palette.bg}" />
  <rect x="36" y="36" width="728" height="928" rx="18" fill="none" stroke="${palette.text}" stroke-opacity="0.22" stroke-width="2" />
  <text x="72" y="96" fill="${palette.text}" fill-opacity="0.78" font-family="Georgia, serif" font-size="24" letter-spacing="4">LOOM &amp; PETAL</text>
  <text x="728" y="96" text-anchor="end" fill="${palette.text}" fill-opacity="0.7" font-family="monospace" font-size="18">FRONT · DEMO PLACEHOLDER</text>
  ${buildSilhouetteSvg(spec.category, palette.accent, palette.text)}
  <text x="72" y="852" fill="${palette.text}" font-family="Georgia, serif" font-size="40" font-weight="600">${escapeXml(spec.productName)}</text>
  <text x="72" y="896" fill="${palette.text}" fill-opacity="0.85" font-family="system-ui, sans-serif" font-size="24">${escapeXml(spec.color)} · ${escapeXml(spec.fabric)} · ${escapeXml(spec.category)}</text>
  <text x="72" y="932" fill="${palette.text}" fill-opacity="0.6" font-family="monospace" font-size="17">${escapeXml(spec.imageKey)}</text>
</svg>
`;
}

function renderDetailSvg(spec: {
  productName: string;
  category: string;
  fabric: string;
  color: string;
  imageKey: string;
}): string {
  const palette = COLOR_SWATCH[spec.color] ?? {
    bg: "#4A1D33",
    accent: "#6B304D",
    text: "#FAF6F0",
  };

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PRODUCT_IMAGE_WIDTH} ${PRODUCT_IMAGE_HEIGHT}" width="${PRODUCT_IMAGE_WIDTH}" height="${PRODUCT_IMAGE_HEIGHT}" role="img" aria-label="${escapeXml(spec.productName)} in ${escapeXml(spec.color)} detail placeholder">
  <defs>
    <pattern id="weave" width="28" height="28" patternUnits="userSpaceOnUse">
      <rect width="28" height="28" fill="${palette.bg}" />
      <path d="M0 14 H28 M14 0 V28" stroke="${palette.accent}" stroke-width="4" opacity="0.55" />
    </pattern>
  </defs>
  <rect width="${PRODUCT_IMAGE_WIDTH}" height="${PRODUCT_IMAGE_HEIGHT}" fill="url(#weave)" />
  <rect x="44" y="44" width="712" height="912" rx="18" fill="${palette.bg}" fill-opacity="0.72" stroke="${palette.text}" stroke-opacity="0.26" stroke-width="2" />
  <text x="80" y="106" fill="${palette.text}" fill-opacity="0.8" font-family="monospace" font-size="18">FABRIC &amp; STITCH DETAIL · DEMO PLACEHOLDER</text>
  <circle cx="400" cy="460" r="190" fill="${palette.accent}" stroke="${palette.text}" stroke-opacity="0.35" stroke-width="3" />
  <circle cx="400" cy="460" r="140" fill="none" stroke="${palette.text}" stroke-opacity="0.35" stroke-dasharray="10 8" stroke-width="2.5" />
  <text x="400" y="452" text-anchor="middle" fill="${palette.text}" font-family="Georgia, serif" font-size="38" font-weight="600">${escapeXml(spec.fabric)}</text>
  <text x="400" y="496" text-anchor="middle" fill="${palette.text}" fill-opacity="0.85" font-family="system-ui, sans-serif" font-size="24">${escapeXml(spec.color)} Weave</text>
  <text x="80" y="852" fill="${palette.text}" font-family="Georgia, serif" font-size="36" font-weight="600">${escapeXml(spec.productName)}</text>
  <text x="80" y="896" fill="${palette.text}" fill-opacity="0.8" font-family="monospace" font-size="18">${escapeXml(spec.imageKey)}-detail</text>
</svg>
`;
}

function renderFallbackSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PRODUCT_IMAGE_WIDTH} ${PRODUCT_IMAGE_HEIGHT}" width="${PRODUCT_IMAGE_WIDTH}" height="${PRODUCT_IMAGE_HEIGHT}" role="img" aria-label="Loom &amp; Petal unavailable product image placeholder">
  <rect width="${PRODUCT_IMAGE_WIDTH}" height="${PRODUCT_IMAGE_HEIGHT}" fill="#F2EAE1" />
  <rect x="40" y="40" width="720" height="920" rx="18" fill="none" stroke="#4A1D33" stroke-opacity="0.28" stroke-width="2" />
  <text x="400" y="470" text-anchor="middle" fill="#4A1D33" font-family="Georgia, serif" font-size="40" font-weight="600">Loom &amp; Petal</text>
  <text x="400" y="518" text-anchor="middle" fill="#5A4F53" font-family="system-ui, sans-serif" font-size="22">Image preview unavailable</text>
  <text x="400" y="558" text-anchor="middle" fill="#5A4F53" font-family="monospace" font-size="16">FALLBACK · 800 × 1000</text>
</svg>
`;
}

function main() {
  const csvPath = path.resolve(process.cwd(), "Loom-Products.csv");
  const outDir = path.resolve(process.cwd(), "public/images/products");
  fs.mkdirSync(outDir, { recursive: true });

  const catalog = parseAndValidateCatalogCsv(fs.readFileSync(csvPath, "utf8"));
  let count = 0;

  for (const spec of catalog.imageSpecs) {
    const frontWebp = path.join(outDir, `${spec.imageKey}-front.webp`);
    const detailWebp = path.join(outDir, `${spec.imageKey}-detail.webp`);
    if (!fs.existsSync(frontWebp)) {
      fs.writeFileSync(
        path.join(outDir, `${spec.imageKey}-front.svg`),
        renderFrontSvg(spec),
        "utf8",
      );
      count += 1;
    }
    if (!fs.existsSync(detailWebp)) {
      fs.writeFileSync(
        path.join(outDir, `${spec.imageKey}-detail.svg`),
        renderDetailSvg(spec),
        "utf8",
      );
      count += 1;
    }
  }

  fs.writeFileSync(
    path.join(outDir, "fallback.svg"),
    renderFallbackSvg(),
    "utf8",
  );

  console.log(
    `Generated ${count} labeled placeholder images (${catalog.imageSpecs.length} color keys × front/detail) + fallback.svg in public/images/products/.`,
  );
}

main();

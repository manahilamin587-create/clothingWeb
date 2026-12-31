export type ProductStatus = "published" | "draft" | "archived";

export interface CsvCatalogRow {
  slug: string;
  name: string;
  category: string;
  description: string;
  fabric: string;
  color: string;
  size: string;
  sku: string;
  pricePkr: number;
  currency: "PKR";
  stock: number;
  imageKey: string;
  status: ProductStatus;
}

export interface ParsedCategory {
  slug: string;
  name: string;
  sortOrder: number;
}

export interface ParsedProduct {
  slug: string;
  name: string;
  categorySlug: string;
  description: string;
  fabric: string;
  status: ProductStatus;
  isFeatured: boolean;
  cutNotes: string;
  careNotes: string;
}

export interface ParsedVariant {
  productSlug: string;
  sku: string;
  color: string;
  size: string;
  pricePkr: number;
  currency: "PKR";
  stock: number;
  imageKey: string;
}

export interface ParsedImageSpec {
  productSlug: string;
  productName: string;
  category: string;
  fabric: string;
  color: string;
  imageKey: string;
}

export interface ValidatedCatalog {
  categories: ParsedCategory[];
  products: ParsedProduct[];
  variants: ParsedVariant[];
  imageSpecs: ParsedImageSpec[];
}

const EXPECTED_HEADER =
  "slug,name,category,description,fabric,color,size,sku,price_pkr,currency,stock,image_key,status";

const VALID_STATUSES = new Set<ProductStatus>([
  "published",
  "draft",
  "archived",
]);

const FEATURED_SLUGS = new Set([
  "noor-cotton-kurta",
  "safa-summer-set",
  "tara-everyday-shirt",
  "sahar-straight-pants",
]);

const CATEGORY_ORDER: Record<string, number> = {
  kurtas: 1,
  sets: 2,
  shirts: 3,
  trousers: 4,
};

const CARE_BY_FABRIC: Record<string, string> = {
  Cotton: "Machine wash cold on gentle cycle. Line dry in shade; warm iron.",
  Lawn: "Hand wash or cold gentle wash separately. Dry flat in shade; medium iron.",
  Linen: "Cold gentle wash with mild detergent. Steam or iron while slightly damp.",
  Cambric: "Cold wash inside out. Line dry in shade and press on medium heat.",
};

export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

export function parseAndValidateCatalogCsv(csvText: string): ValidatedCatalog {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) {
    throw new Error("CSV must include a header row and at least one data row.");
  }

  if (lines[0] !== EXPECTED_HEADER) {
    throw new Error(
      `Unexpected CSV header. Expected "${EXPECTED_HEADER}", got "${lines[0]}".`,
    );
  }

  const errors: string[] = [];
  const rows: CsvCatalogRow[] = [];
  const seenSkus = new Set<string>();
  const seenCombos = new Set<string>();

  for (let idx = 1; idx < lines.length; idx += 1) {
    const lineNum = idx + 1;
    const cols = parseCsvLine(lines[idx]);
    if (cols.length !== 13) {
      errors.push(`Line ${lineNum}: expected 13 columns, found ${cols.length}.`);
      continue;
    }

    const [
      slug,
      name,
      category,
      description,
      fabric,
      color,
      size,
      sku,
      priceRaw,
      currency,
      stockRaw,
      imageKey,
      statusRaw,
    ] = cols;

    if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      errors.push(`Line ${lineNum}: invalid slug "${slug}".`);
    }
    if (!name) errors.push(`Line ${lineNum}: missing product name.`);
    if (!category) errors.push(`Line ${lineNum}: missing category.`);
    if (!fabric) errors.push(`Line ${lineNum}: missing fabric.`);
    if (!color) errors.push(`Line ${lineNum}: missing color.`);
    if (!size) errors.push(`Line ${lineNum}: missing size.`);
    if (!sku) errors.push(`Line ${lineNum}: missing SKU.`);
    if (!imageKey) errors.push(`Line ${lineNum}: missing image_key.`);

    if (currency !== "PKR") {
      errors.push(`Line ${lineNum}: unsupported currency "${currency}" (expected PKR).`);
    }

    if (!/^\d+$/.test(priceRaw)) {
      errors.push(`Line ${lineNum}: price_pkr "${priceRaw}" must be a non-negative integer.`);
    }
    if (!/^\d+$/.test(stockRaw)) {
      errors.push(`Line ${lineNum}: stock "${stockRaw}" must be a non-negative integer.`);
    }

    if (!VALID_STATUSES.has(statusRaw as ProductStatus)) {
      errors.push(`Line ${lineNum}: invalid status "${statusRaw}".`);
    }

    if (seenSkus.has(sku)) {
      errors.push(`Line ${lineNum}: duplicate SKU "${sku}".`);
    } else if (sku) {
      seenSkus.add(sku);
    }

    const comboKey = `${slug}::${color.toLowerCase()}::${size.toLowerCase()}`;
    if (seenCombos.has(comboKey)) {
      errors.push(
        `Line ${lineNum}: duplicate variant combination (${slug}, ${color}, ${size}).`,
      );
    } else {
      seenCombos.add(comboKey);
    }

    rows.push({
      slug,
      name,
      category,
      description,
      fabric,
      color,
      size,
      sku,
      pricePkr: Number(priceRaw),
      currency: "PKR",
      stock: Number(stockRaw),
      imageKey,
      status: statusRaw as ProductStatus,
    });
  }

  // Cross-row consistency per slug (reject conflicting names, categories, fabrics, statuses)
  const productMap = new Map<string, ParsedProduct>();
  const categoryMap = new Map<string, ParsedCategory>();
  const imageSpecMap = new Map<string, ParsedImageSpec>();
  const variants: ParsedVariant[] = [];

  for (const row of rows) {
    const categorySlug = slugify(row.category);
    if (!categoryMap.has(categorySlug)) {
      categoryMap.set(categorySlug, {
        slug: categorySlug,
        name: row.category,
        sortOrder: CATEGORY_ORDER[categorySlug] ?? categoryMap.size + 10,
      });
    }

    const existing = productMap.get(row.slug);
    if (!existing) {
      productMap.set(row.slug, {
        slug: row.slug,
        name: row.name,
        categorySlug,
        description: row.description,
        fabric: row.fabric,
        status: row.status,
        isFeatured: FEATURED_SLUGS.has(row.slug),
        cutNotes: row.description,
        careNotes:
          CARE_BY_FABRIC[row.fabric] ??
          "Cold gentle wash with mild detergent. Dry in shade.",
      });
    } else {
      if (existing.name !== row.name) {
        errors.push(
          `Slug "${row.slug}": conflicting name "${row.name}" vs "${existing.name}".`,
        );
      }
      if (existing.status !== row.status) {
        errors.push(
          `Slug "${row.slug}": conflicting status "${row.status}" vs "${existing.status}".`,
        );
      }
      if (existing.categorySlug !== categorySlug) {
        errors.push(
          `Slug "${row.slug}": conflicting category "${row.category}" vs "${existing.categorySlug}".`,
        );
      }
      if (existing.fabric !== row.fabric) {
        errors.push(
          `Slug "${row.slug}": conflicting fabric "${row.fabric}" vs "${existing.fabric}".`,
        );
      }
    }

    variants.push({
      productSlug: row.slug,
      sku: row.sku,
      color: row.color,
      size: row.size,
      pricePkr: row.pricePkr,
      currency: "PKR",
      stock: row.stock,
      imageKey: row.imageKey,
    });

    const imageMapKey = `${row.slug}::${row.imageKey}`;
    if (!imageSpecMap.has(imageMapKey)) {
      imageSpecMap.set(imageMapKey, {
        productSlug: row.slug,
        productName: row.name,
        category: row.category,
        fabric: row.fabric,
        color: row.color,
        imageKey: row.imageKey,
      });
    }
  }

  if (errors.length > 0) {
    throw new Error(`CSV validation failed (${errors.length} issue(s)):\n- ${errors.join("\n- ")}`);
  }

  return {
    categories: Array.from(categoryMap.values()).sort(
      (a, b) => a.sortOrder - b.sortOrder,
    ),
    products: Array.from(productMap.values()),
    variants,
    imageSpecs: Array.from(imageSpecMap.values()),
  };
}

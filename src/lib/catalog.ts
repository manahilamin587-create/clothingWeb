import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resolveProductImageRecord } from "@/lib/media";

export const PAGE_SIZE = 12;

export type SortOption = "newest" | "price_asc" | "price_desc";

export interface CatalogVariant {
  id: string;
  sku: string;
  color: string;
  size: string;
  pricePkr: number;
  currency: string;
  stock: number;
  imageKey: string;
}

export interface CatalogImage {
  id: string;
  color: string;
  imageKey: string;
  path: string;
  alt: string;
  width: number;
  height: number;
  sortPosition: number;
  usageRights: string;
}

export interface CatalogProduct {
  id: string;
  slug: string;
  name: string;
  description: string;
  fabric: string;
  status: string;
  isFeatured: boolean;
  cutNotes: string;
  careNotes: string;
  createdAt: string;
  category: {
    id: string;
    slug: string;
    name: string;
  };
  variants: CatalogVariant[];
  images: CatalogImage[];
  minPricePkr: number;
  maxPricePkr: number;
  totalStock: number;
  colors: string[];
  sizes: string[];
  coverImage: {
    path: string;
    alt: string;
    width?: number;
    height?: number;
  };
  hoverImage?: {
    path: string;
    alt: string;
    width: number;
    height: number;
  } | null;
}

export interface CatalogFilterInput {
  q?: string;
  category?: string;
  size?: string;
  color?: string;
  fabric?: string;
  inStock?: boolean;
  minPrice?: number | null;
  maxPrice?: number | null;
  sort?: SortOption;
  page?: number;
}

export interface CatalogFacets {
  categories: { slug: string; name: string; count: number }[];
  colors: string[];
  sizes: string[];
  fabrics: string[];
  minPricePkr: number;
  maxPricePkr: number;
}

export interface PaginatedCatalogResult {
  items: CatalogProduct[];
  totalItems: number;
  totalPages: number;
  page: number;
  pageSize: number;
  facets: CatalogFacets;
}

interface RawCategoryRow {
  id: string;
  slug: string;
  name: string;
  description?: string;
  sort_order?: number;
}

interface RawProductRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  fabric: string;
  status: string;
  is_featured: boolean;
  cut_notes: string;
  care_notes: string;
  created_at: string;
  categories: RawCategoryRow | RawCategoryRow[] | null;
  variants: {
    id: string;
    sku: string;
    color: string;
    size: string;
    price_pkr: number;
    currency: string;
    stock: number;
    image_key: string;
  }[];
  product_images: {
    id: string;
    color: string;
    image_key: string;
    path: string;
    alt: string;
    width: number;
    height: number;
    sort_position: number;
    usage_rights: string;
  }[];
}

const SIZE_ORDER: Record<string, number> = { XS: 0, S: 1, M: 2, L: 3, XL: 4 };

export function normalizeSearchQuery(raw: string | undefined): string {
  if (!raw) return "";
  return raw.replace(/\s+/g, " ").trim().slice(0, 80);
}

export function parseCatalogSearchParams(
  raw: Record<string, string | string[] | undefined>,
  forcedCategorySlug?: string,
): CatalogFilterInput {
  const first = (val: string | string[] | undefined): string | undefined =>
    Array.isArray(val) ? val[0] : val;

  const q = normalizeSearchQuery(first(raw.q));
  const category = forcedCategorySlug ?? first(raw.category)?.trim() ?? "";
  const size = first(raw.size)?.trim().toUpperCase() ?? "";
  const color = first(raw.color)?.trim() ?? "";
  const fabric = first(raw.fabric)?.trim() ?? "";
  const inStockParam = first(raw.inStock)?.trim();
  const inStock = inStockParam === "1" || inStockParam === "true";

  const minRaw = first(raw.minPrice)?.trim();
  const maxRaw = first(raw.maxPrice)?.trim();
  const minPrice =
    minRaw && /^\d+$/.test(minRaw) ? Number.parseInt(minRaw, 10) : null;
  const maxPrice =
    maxRaw && /^\d+$/.test(maxRaw) ? Number.parseInt(maxRaw, 10) : null;

  const sortRaw = first(raw.sort)?.trim();
  const sort: SortOption =
    sortRaw === "price_asc" || sortRaw === "price_desc" || sortRaw === "newest"
      ? sortRaw
      : "newest";

  const pageRaw = first(raw.page)?.trim();
  const parsedPage =
    pageRaw && /^\d+$/.test(pageRaw) ? Number.parseInt(pageRaw, 10) : 1;
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  return {
    q: q || undefined,
    category: category || undefined,
    size: size || undefined,
    color: color || undefined,
    fabric: fabric || undefined,
    inStock,
    minPrice,
    maxPrice,
    sort,
    page,
  };
}

function hydrateProduct(row: RawProductRow): CatalogProduct {
  const catRaw = Array.isArray(row.categories)
    ? row.categories[0]
    : row.categories;

  const variants: CatalogVariant[] = [...(row.variants ?? [])]
    .map((v) => ({
      id: v.id,
      sku: v.sku,
      color: v.color,
      size: v.size,
      pricePkr: v.price_pkr,
      currency: v.currency,
      stock: v.stock,
      imageKey: v.image_key,
    }))
    .sort((a, b) => {
      if (a.color !== b.color) return a.color.localeCompare(b.color);
      return (SIZE_ORDER[a.size] ?? 99) - (SIZE_ORDER[b.size] ?? 99);
    });

  const images: CatalogImage[] = [...(row.product_images ?? [])]
    .map((img) => {
      const resolved = resolveProductImageRecord({
        imageKey: img.image_key,
        sortPosition: img.sort_position,
        path: img.path,
        alt: img.alt,
        width: img.width,
        height: img.height,
        usageRights: img.usage_rights,
        fallbackAlt: `${row.name} in ${img.color}`,
      });
      return {
        id: img.id,
        color: img.color,
        imageKey: img.image_key,
        path: resolved.path,
        alt: resolved.alt,
        width: resolved.width,
        height: resolved.height,
        sortPosition: img.sort_position,
        usageRights: resolved.usageRights,
      };
    })
    .sort((a, b) => {
      if (a.sortPosition !== b.sortPosition) return a.sortPosition - b.sortPosition;
      return a.color.localeCompare(b.color);
    });

  const prices = variants.map((v) => v.pricePkr);
  const minPricePkr = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPricePkr = prices.length > 0 ? Math.max(...prices) : 0;
  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
  const colors = Array.from(new Set(variants.map((v) => v.color)));
  const sizes = Array.from(new Set(variants.map((v) => v.size))).sort(
    (a, b) => (SIZE_ORDER[a] ?? 99) - (SIZE_ORDER[b] ?? 99),
  );

  const firstColor = colors[0];
  const firstColorImages = images
    .filter((i) => i.color === firstColor)
    .sort((a, b) => a.sortPosition - b.sortPosition);
  const preferredCover = firstColorImages[0] ?? images[0];
  const preferredHover = firstColorImages[1] ?? null;

  const fallbackCover = resolveProductImageRecord({
    path: preferredCover?.path,
    alt: preferredCover?.alt,
    width: preferredCover?.width,
    height: preferredCover?.height,
    fallbackAlt: `${row.name} — front view`,
  });

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    fabric: row.fabric,
    status: row.status,
    isFeatured: row.is_featured,
    cutNotes: row.cut_notes,
    careNotes: row.care_notes,
    createdAt: row.created_at,
    category: {
      id: catRaw?.id ?? "",
      slug: catRaw?.slug ?? "",
      name: catRaw?.name ?? "",
    },
    variants,
    images,
    minPricePkr,
    maxPricePkr,
    totalStock,
    colors,
    sizes,
    coverImage: {
      path: fallbackCover.path,
      alt: fallbackCover.alt,
      width: fallbackCover.width,
      height: fallbackCover.height,
    },
    hoverImage: preferredHover
      ? {
          path: preferredHover.path,
          alt: preferredHover.alt,
          width: preferredHover.width,
          height: preferredHover.height,
        }
      : null,
  };
}

/**
 * Pure filter + sort engine for published products.
 * Matches color, size, inStock, and price range on the SAME variant row (Task 2.4).
 */
export function filterAndSortCatalog(
  allPublished: CatalogProduct[],
  filters: CatalogFilterInput,
): PaginatedCatalogResult {
  const categoryCounts = new Map<string, { slug: string; name: string; count: number }>();
  const colorSet = new Set<string>();
  const sizeSet = new Set<string>();
  const fabricSet = new Set<string>();
  let globalMinPrice = Number.POSITIVE_INFINITY;
  let globalMaxPrice = 0;

  for (const product of allPublished) {
    const existingCat = categoryCounts.get(product.category.slug);
    if (existingCat) {
      existingCat.count += 1;
    } else if (product.category.slug) {
      categoryCounts.set(product.category.slug, {
        slug: product.category.slug,
        name: product.category.name,
        count: 1,
      });
    }
    fabricSet.add(product.fabric);
    for (const v of product.variants) {
      colorSet.add(v.color);
      sizeSet.add(v.size);
      if (v.pricePkr < globalMinPrice) globalMinPrice = v.pricePkr;
      if (v.pricePkr > globalMaxPrice) globalMaxPrice = v.pricePkr;
    }
  }

  const queryLower = normalizeSearchQuery(filters.q).toLowerCase();
  const categoryLower = filters.category?.toLowerCase() ?? "";
  const fabricLower = filters.fabric?.toLowerCase() ?? "";
  const colorLower = filters.color?.toLowerCase() ?? "";
  const sizeUpper = filters.size?.toUpperCase() ?? "";

  const matched = allPublished.filter((product) => {
    if (categoryLower) {
      const matchesCat =
        product.category.slug.toLowerCase() === categoryLower ||
        product.category.name.toLowerCase() === categoryLower;
      if (!matchesCat) return false;
    }

    if (fabricLower && product.fabric.toLowerCase() !== fabricLower) {
      return false;
    }

    if (queryLower) {
      const matchesQuery =
        product.name.toLowerCase().includes(queryLower) ||
        product.fabric.toLowerCase().includes(queryLower) ||
        product.category.name.toLowerCase().includes(queryLower);
      if (!matchesQuery) return false;
    }

    // Variant-level matching: size, color, inStock, and price MUST hold on the SAME variant!
    const hasVariantFilter =
      Boolean(colorLower) ||
      Boolean(sizeUpper) ||
      Boolean(filters.inStock) ||
      filters.minPrice != null ||
      filters.maxPrice != null;

    if (hasVariantFilter) {
      const anyVariantMatches = product.variants.some((v) => {
        if (colorLower && v.color.toLowerCase() !== colorLower) return false;
        if (sizeUpper && v.size.toUpperCase() !== sizeUpper) return false;
        if (filters.inStock && v.stock <= 0) return false;
        if (filters.minPrice != null && v.pricePkr < filters.minPrice) return false;
        if (filters.maxPrice != null && v.pricePkr > filters.maxPrice) return false;
        return true;
      });
      if (!anyVariantMatches) return false;
    }

    return true;
  });

  // Sort with stable ID tie-break (Task 2.4)
  const sort = filters.sort ?? "newest";
  matched.sort((a, b) => {
    if (sort === "price_asc") {
      if (a.minPricePkr !== b.minPricePkr) return a.minPricePkr - b.minPricePkr;
      return a.id.localeCompare(b.id);
    }
    if (sort === "price_desc") {
      if (a.minPricePkr !== b.minPricePkr) return b.minPricePkr - a.minPricePkr;
      return a.id.localeCompare(b.id);
    }
    // newest: created_at DESC, then stable slug/id tie-break
    const timeDiff =
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.id.localeCompare(b.id);
  });

  const totalItems = matched.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, filters.page ?? 1), totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const items = matched.slice(start, start + PAGE_SIZE);

  return {
    items,
    totalItems,
    totalPages,
    page: safePage,
    pageSize: PAGE_SIZE,
    facets: {
      categories: Array.from(categoryCounts.values()).sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
      colors: Array.from(colorSet).sort((a, b) => a.localeCompare(b)),
      sizes: Array.from(sizeSet).sort(
        (a, b) => (SIZE_ORDER[a] ?? 99) - (SIZE_ORDER[b] ?? 99),
      ),
      fabrics: Array.from(fabricSet).sort((a, b) => a.localeCompare(b)),
      minPricePkr: Number.isFinite(globalMinPrice) ? globalMinPrice : 0,
      maxPricePkr: globalMaxPrice,
    },
  };
}

export async function fetchAllPublishedProducts(): Promise<CatalogProduct[]> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, slug, name, description, fabric, status, is_featured, cut_notes, care_notes, created_at, categories(id, slug, name), variants(id, sku, color, size, price_pkr, currency, stock, image_key), product_images(id, color, image_key, path, alt, width, height, sort_position, usage_rights)",
    )
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .order("id", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch published catalog: ${error.message}`);
  }

  return ((data ?? []) as RawProductRow[]).map(hydrateProduct);
}

export async function fetchPublishedProductBySlug(
  slug: string,
): Promise<CatalogProduct | null> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id, slug, name, description, fabric, status, is_featured, cut_notes, care_notes, created_at, categories(id, slug, name), variants(id, sku, color, size, price_pkr, currency, stock, image_key), product_images(id, color, image_key, path, alt, width, height, sort_position, usage_rights)",
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load product "${slug}": ${error.message}`);
  }
  if (!data) return null;

  return hydrateProduct(data as RawProductRow);
}

export async function fetchCategories(): Promise<
  { id: string; slug: string; name: string; sortOrder: number }[]
> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, slug, name, sort_order")
    .order("sort_order", { ascending: true });

  if (error) {
    throw new Error(`Failed to load categories: ${error.message}`);
  }

  return (data ?? []).map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    sortOrder: c.sort_order,
  }));
}

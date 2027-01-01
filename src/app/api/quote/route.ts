import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveProductImageRecord, resolveSafeMediaPath } from "@/lib/media";
import {
  calculateOrderPricing,
  DEFAULT_DELIVERY_FEE_PKR,
  DEFAULT_FREE_SHIPPING_THRESHOLD_PKR,
  normalizeCouponCode,
  type CouponRule,
  type ShippingRule,
} from "@/lib/pricing";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const quoteRequestSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        qty: z.number().int().min(1).max(99),
        expectedPricePkr: z.number().int().nonnegative().optional(),
      }),
    )
    .max(50),
  city: z.string().trim().max(60).optional(),
  couponCode: z.string().trim().max(40).optional().nullable(),
});

export interface QuoteConflict {
  variantId: string;
  sku: string | null;
  type: "unavailable" | "sold_out" | "insufficient_stock" | "price_changed";
  message: string;
  availableStock: number;
  currentPricePkr?: number;
  previousPricePkr?: number;
}

export interface QuotedLineItem {
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  sku: string;
  color: string;
  size: string;
  unitPricePkr: number;
  requestedQty: number;
  effectiveQty: number;
  availableStock: number;
  lineTotalPkr: number;
  imagePath: string;
  imageAlt: string;
  status: "ok" | "unavailable" | "sold_out" | "insufficient_stock" | "price_changed";
  conflictMessage: string | null;
}

interface RawQuotedVariant {
  id: string;
  sku: string;
  color: string;
  size: string;
  price_pkr: number;
  stock: number;
  image_key: string;
  products:
    | {
        id: string;
        slug: string;
        name: string;
        status: string;
        product_images: {
          color: string;
          image_key: string;
          path: string;
          alt: string;
          sort_position: number;
        }[];
      }
    | {
        id: string;
        slug: string;
        name: string;
        status: string;
        product_images: {
          color: string;
          image_key: string;
          path: string;
          alt: string;
          sort_position: number;
        }[];
      }[]
    | null;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = quoteRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid quote request.", issues: parsed.error.issues },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Combine duplicate variantIds cleanly (Implementation Contract 01)
  const combined = new Map<
    string,
    { variantId: string; qty: number; expectedPricePkr?: number }
  >();
  for (const item of parsed.data.items) {
    const existing = combined.get(item.variantId);
    if (existing) {
      existing.qty = Math.min(99, existing.qty + item.qty);
    } else {
      combined.set(item.variantId, { ...item });
    }
  }

  const requestedItems = Array.from(combined.values());
  const supabase = await createServerSupabaseClient();

  // Load shipping rules
  const { data: shippingRows } = await supabase
    .from("shipping_rules")
    .select("city, fee_pkr, free_threshold_pkr, estimated_days, enabled")
    .eq("enabled", true);

  const cityInput = (parsed.data.city ?? "Lahore").trim();
  const matchedShippingRow = (shippingRows ?? []).find(
    (row) => row.city.toLowerCase() === cityInput.toLowerCase(),
  );

  const shippingRule: ShippingRule = matchedShippingRow
    ? {
        city: matchedShippingRow.city,
        feePkr: matchedShippingRow.fee_pkr,
        freeThresholdPkr: matchedShippingRow.free_threshold_pkr,
        estimatedDays: matchedShippingRow.estimated_days,
        enabled: matchedShippingRow.enabled,
      }
    : {
        city: cityInput || "Lahore",
        feePkr: DEFAULT_DELIVERY_FEE_PKR,
        freeThresholdPkr: DEFAULT_FREE_SHIPPING_THRESHOLD_PKR,
        estimatedDays: "2–4 business days",
        enabled: false,
      };

  const citySupported = Boolean(matchedShippingRow);

  // Load coupon rule if provided
  const normalizedCode = normalizeCouponCode(parsed.data.couponCode);
  let couponRule: CouponRule | null = null;
  if (normalizedCode) {
    const { data: couponRow } = await supabase
      .from("coupons")
      .select("code, percentage, starts_at, ends_at, enabled")
      .eq("code", normalizedCode)
      .maybeSingle();

    if (couponRow) {
      couponRule = {
        code: couponRow.code,
        percentage: couponRow.percentage,
        startsAt: couponRow.starts_at,
        endsAt: couponRow.ends_at,
        enabled: couponRow.enabled,
      };
    }
  }

  if (requestedItems.length === 0) {
    const pricing = calculateOrderPricing({
      lines: [],
      requestedCouponCode: normalizedCode || null,
      couponRule,
      shippingRule,
    });

    return NextResponse.json(
      {
        ...pricing,
        lines: [],
        conflicts: [],
        hasBlockingConflicts: false,
        shipping: {
          city: shippingRule.city,
          citySupported,
          estimatedDays: shippingRule.estimatedDays,
          supportedCities: (shippingRows ?? []).map((r) => r.city),
        },
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const variantIds = requestedItems.map((i) => i.variantId);
  const { data: variantRows, error: variantError } = await supabase
    .from("variants")
    .select(
      "id, sku, color, size, price_pkr, stock, image_key, products(id, slug, name, status, product_images(color, image_key, path, alt, sort_position))",
    )
    .in("id", variantIds);

  if (variantError) {
    return NextResponse.json(
      { error: "Unable to compute quote right now." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  const byId = new Map<string, RawQuotedVariant>();
  for (const row of (variantRows ?? []) as RawQuotedVariant[]) {
    byId.set(row.id, row);
  }

  const lines: QuotedLineItem[] = [];
  const conflicts: QuoteConflict[] = [];
  const priceableLines: { variantId: string; unitPricePkr: number; qty: number }[] =
    [];

  for (const reqItem of requestedItems) {
    const row = byId.get(reqItem.variantId);
    const product = row
      ? Array.isArray(row.products)
        ? row.products[0]
        : row.products
      : null;

    if (!row || !product || product.status !== "published") {
      const msg = "This item is no longer available and should be removed.";
      conflicts.push({
        variantId: reqItem.variantId,
        sku: row?.sku ?? null,
        type: "unavailable",
        message: msg,
        availableStock: 0,
      });
      lines.push({
        variantId: reqItem.variantId,
        productId: product?.id ?? "",
        productSlug: product?.slug ?? "",
        productName: product?.name ?? "Unavailable item",
        sku: row?.sku ?? "UNAVAILABLE",
        color: row?.color ?? "—",
        size: row?.size ?? "—",
        unitPricePkr: 0,
        requestedQty: reqItem.qty,
        effectiveQty: 0,
        availableStock: 0,
        lineTotalPkr: 0,
        imagePath: resolveSafeMediaPath(null),
        imageAlt: "Unavailable product",
        status: "unavailable",
        conflictMessage: msg,
      });
      continue;
    }

    const matchingImages = [...(product.product_images ?? [])]
      .filter((img) => img.color === row.color)
      .sort((a, b) => a.sort_position - b.sort_position);
    const cover = matchingImages[0] ?? product.product_images?.[0];
    const resolvedCover = resolveProductImageRecord({
      imageKey: cover?.image_key ?? row.image_key,
      sortPosition: cover?.sort_position ?? 0,
      path: cover?.path,
      alt: cover?.alt,
      fallbackAlt: `${product.name} in ${row.color}`,
    });

    let status: QuotedLineItem["status"] = "ok";
    let conflictMessage: string | null = null;
    let effectiveQty = reqItem.qty;

    if (row.stock <= 0) {
      status = "sold_out";
      effectiveQty = 0;
      conflictMessage = `${product.name} (${row.color} ${row.size}) is now sold out.`;
      conflicts.push({
        variantId: row.id,
        sku: row.sku,
        type: "sold_out",
        message: conflictMessage,
        availableStock: 0,
        currentPricePkr: row.price_pkr,
      });
    } else if (reqItem.qty > row.stock) {
      status = "insufficient_stock";
      effectiveQty = row.stock;
      conflictMessage = `Only ${row.stock} ${row.stock === 1 ? "unit" : "units"} left in ${row.color} ${row.size} (you requested ${reqItem.qty}).`;
      conflicts.push({
        variantId: row.id,
        sku: row.sku,
        type: "insufficient_stock",
        message: conflictMessage,
        availableStock: row.stock,
        currentPricePkr: row.price_pkr,
      });
    } else if (
      reqItem.expectedPricePkr != null &&
      reqItem.expectedPricePkr !== row.price_pkr
    ) {
      status = "price_changed";
      conflictMessage = `Price updated from PKR ${reqItem.expectedPricePkr.toLocaleString("en-PK")} to PKR ${row.price_pkr.toLocaleString("en-PK")}. Please review before checkout.`;
      conflicts.push({
        variantId: row.id,
        sku: row.sku,
        type: "price_changed",
        message: conflictMessage,
        availableStock: row.stock,
        currentPricePkr: row.price_pkr,
        previousPricePkr: reqItem.expectedPricePkr,
      });
    }

    if (effectiveQty > 0) {
      priceableLines.push({
        variantId: row.id,
        unitPricePkr: row.price_pkr,
        qty: effectiveQty,
      });
    }

    lines.push({
      variantId: row.id,
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      sku: row.sku,
      color: row.color,
      size: row.size,
      unitPricePkr: row.price_pkr,
      requestedQty: reqItem.qty,
      effectiveQty,
      availableStock: row.stock,
      lineTotalPkr: row.price_pkr * effectiveQty,
      imagePath: resolvedCover.path,
      imageAlt: resolvedCover.alt,
      status,
      conflictMessage,
    });
  }

  const pricing = calculateOrderPricing({
    lines: priceableLines,
    requestedCouponCode: normalizedCode || null,
    couponRule,
    shippingRule,
  });

  return NextResponse.json(
    {
      ...pricing,
      lines,
      conflicts,
      hasBlockingConflicts: conflicts.length > 0,
      shipping: {
        city: shippingRule.city,
        citySupported,
        estimatedDays: shippingRule.estimatedDays,
        supportedCities: (shippingRows ?? []).map((r) => r.city),
      },
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

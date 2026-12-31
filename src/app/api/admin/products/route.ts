import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, getStaffSession } from "@/lib/auth";
import {
  isPublicDemoStrict,
  validateProductImageSpec,
  verifySameOrigin,
} from "@/lib/request-guard";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const variantInputSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(4)
    .max(32)
    .regex(/^[A-Za-z0-9-]+$/, "SKU may contain letters, numbers, and hyphens."),
  color: z.string().trim().min(2).max(40),
  size: z.enum(["S", "M", "L"]),
  pricePkr: z.number().int().positive().max(500000),
  stock: z.number().int().min(0).max(9999),
});

const imageInputSchema = z.object({
  color: z.string().trim().min(2).max(40),
  path: z.string().trim().min(5).max(300),
  alt: z.string().trim().min(3).max(200),
  position: z.number().int().min(0).max(20).default(0),
  mimeType: z.string().optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
});

const createProductSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(3)
    .max(80)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must be lowercase letters, numbers, and hyphens.",
    ),
  name: z.string().trim().min(3).max(120),
  categoryId: z.string().uuid(),
  fabric: z.string().trim().min(2).max(80),
  cutNotes: z.string().trim().max(240).optional().default("Relaxed everyday cut."),
  careNotes: z.string().trim().max(240).optional().default("Cold gentle wash, line dry."),
  description: z.string().trim().min(5).max(1000),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
  isFeatured: z.boolean().default(false),
  variants: z.array(variantInputSchema).min(1).max(30),
  images: z.array(imageInputSchema).max(20).optional(),
});

function colorSlug(color: string): string {
  return color
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function POST(request: Request) {
  if (isPublicDemoStrict()) {
    return NextResponse.json(
      { error: "Staff edits are disabled on the public demo preview." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin mutation rejected." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json(
      { error: "Staff permission required." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid product fields.", issues: parsed.error.issues },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const data = parsed.data;
  const images = data.images ?? [];
  for (const img of images) {
    const check = validateProductImageSpec(img);
    if (!check.ok) {
      return NextResponse.json(
        { error: check.error },
        { status: 422, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  const supabase = await createServerSupabaseClient();
  const { data: product, error: prodErr } = await supabase
    .from("products")
    .insert({
      slug: data.slug.toLowerCase(),
      name: data.name,
      category_id: data.categoryId,
      fabric: data.fabric,
      cut_notes: data.cutNotes,
      care_notes: data.careNotes,
      description: data.description,
      status: data.status,
      is_featured: data.isFeatured,
    })
    .select("id, slug, name, status")
    .single();

  if (prodErr || !product) {
    return NextResponse.json(
      { error: "Could not create style (slug may already exist)." },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  const variantRows = data.variants.map((v) => ({
    product_id: product.id,
    sku: v.sku.toUpperCase(),
    color: v.color,
    size: v.size,
    price_pkr: v.pricePkr,
    stock: v.stock,
    image_key: `${product.slug}-${colorSlug(v.color)}`,
  }));

  const { error: varErr } = await supabase.from("variants").insert(variantRows);
  if (varErr) {
    await supabase.from("products").delete().eq("id", product.id);
    return NextResponse.json(
      { error: "Could not create variants (duplicate SKU or color/size combination)." },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  const imageRows =
    images.length > 0
      ? images.map((img, idx) => ({
          product_id: product.id,
          color: img.color,
          image_key: `${product.slug}-${colorSlug(img.color)}`,
          path: img.path,
          alt: img.alt,
          width: img.width ?? 800,
          height: img.height ?? 1000,
          sort_position: img.position ?? idx,
          usage_rights: "Original Loom & Petal demo asset",
        }))
      : Array.from(new Set(data.variants.map((v) => v.color))).map(
          (color, idx) => ({
            product_id: product.id,
            color,
            image_key: `${product.slug}-${colorSlug(color)}`,
            path: "/images/products/fallback.svg",
            alt: `${data.name} in ${color}`,
            width: 800,
            height: 1000,
            sort_position: idx,
            usage_rights: "Original Loom & Petal demo asset",
          }),
        );

  await supabase.from("product_images").insert(imageRows);

  await supabase.from("audit_logs").insert({
    actor_id: staff.user.id,
    action: "product_created",
    entity_type: "product",
    entity_id: product.id,
    details: {
      slug: product.slug,
      status: product.status,
      variantCount: variantRows.length,
    },
  });

  revalidatePath("/", "layout");
  revalidatePath("/shop");
  revalidatePath(`/products/${product.slug}`);

  return NextResponse.json(
    { product },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}

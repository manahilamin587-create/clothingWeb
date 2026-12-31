import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, getStaffSession } from "@/lib/auth";
import {
  validateProductImageSpec,
  verifySameOrigin,
} from "@/lib/request-guard";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const updateProductSchema = z.object({
  name: z.string().trim().min(3).max(120).optional(),
  categoryId: z.string().uuid().optional(),
  fabric: z.string().trim().min(2).max(80).optional(),
  cutNotes: z.string().trim().max(240).optional(),
  careNotes: z.string().trim().max(240).optional(),
  description: z.string().trim().min(5).max(1000).optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  isFeatured: z.boolean().optional(),
  variantPriceUpdates: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        pricePkr: z.number().int().positive().max(500000),
      }),
    )
    .optional(),
  imageUpdates: z
    .array(
      z.object({
        imageId: z.string().uuid(),
        position: z.number().int().min(0).max(50),
        alt: z.string().trim().min(3).max(200).optional(),
        path: z.string().trim().min(5).max(300).optional(),
      }),
    )
    .optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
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

  const parsed = updateProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update fields.", issues: parsed.error.issues },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id } = await context.params;
  const data = parsed.data;
  const supabase = await createServerSupabaseClient();

  if (data.imageUpdates) {
    for (const img of data.imageUpdates) {
      if (img.path) {
        const check = validateProductImageSpec({ path: img.path });
        if (!check.ok) {
          return NextResponse.json(
            { error: check.error },
            { status: 422, headers: { "Cache-Control": "no-store" } },
          );
        }
      }
    }
  }

  const productPatch: Record<string, unknown> = {};
  if (data.name !== undefined) productPatch.name = data.name;
  if (data.categoryId !== undefined) productPatch.category_id = data.categoryId;
  if (data.fabric !== undefined) productPatch.fabric = data.fabric;
  if (data.cutNotes !== undefined) productPatch.cut_notes = data.cutNotes;
  if (data.careNotes !== undefined) productPatch.care_notes = data.careNotes;
  if (data.description !== undefined) productPatch.description = data.description;
  if (data.status !== undefined) productPatch.status = data.status;
  if (data.isFeatured !== undefined) productPatch.is_featured = data.isFeatured;

  let updatedProduct = null;
  if (Object.keys(productPatch).length > 0) {
    const { data: prod, error } = await supabase
      .from("products")
      .update(productPatch)
      .eq("id", id)
      .select("id, slug, name, status, is_featured")
      .maybeSingle();

    if (error || !prod) {
      return NextResponse.json(
        { error: "Unable to update style." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
    updatedProduct = prod;
  }

  if (data.variantPriceUpdates && data.variantPriceUpdates.length > 0) {
    for (const upd of data.variantPriceUpdates) {
      await supabase
        .from("variants")
        .update({ price_pkr: upd.pricePkr })
        .eq("id", upd.variantId)
        .eq("product_id", id);
    }
  }

  if (data.imageUpdates && data.imageUpdates.length > 0) {
    for (const img of data.imageUpdates) {
      const imgPatch: Record<string, unknown> = { sort_position: img.position };
      if (img.alt !== undefined) imgPatch.alt = img.alt;
      if (img.path !== undefined) imgPatch.path = img.path;
      await supabase
        .from("product_images")
        .update(imgPatch)
        .eq("id", img.imageId)
        .eq("product_id", id);
    }
  }

  await supabase.from("audit_logs").insert({
    actor_id: staff.user.id,
    action: "product_updated",
    entity_type: "product",
    entity_id: id,
    details: {
      changedFields: Object.keys(productPatch),
      variantPriceUpdates: data.variantPriceUpdates?.length ?? 0,
      imageUpdates: data.imageUpdates?.length ?? 0,
    },
  });

  revalidatePath("/", "layout");
  revalidatePath("/shop");
  revalidatePath("/collections/[slug]", "page");
  revalidatePath("/products/[slug]", "page");
  revalidatePath("/sitemap.xml");

  return NextResponse.json(
    { ok: true, product: updatedProduct },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Historical order records reference variants/products. Hard delete is refused;
 * staff archive styles via PATCH { status: "archived" }.
 */
export async function DELETE() {
  return NextResponse.json(
    {
      error:
        "Products cannot be hard-deleted so historical order records stay intact. Archive the style instead.",
    },
    { status: 409, headers: { "Cache-Control": "no-store" } },
  );
}

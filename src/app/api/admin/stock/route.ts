import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, getStaffSession } from "@/lib/auth";
import { isPublicDemoStrict } from "@/lib/request-guard";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const stockAdjustSchema = z.object({
  sku: z.string().trim().min(3).max(40),
  delta: z.number().int().refine((n) => n !== 0, "Delta cannot be zero"),
  reason: z.string().trim().min(3).max(160),
  actionKey: z.string().trim().min(6).max(120),
});

export async function POST(request: Request) {
  if (isPublicDemoStrict()) {
    return NextResponse.json(
      { error: "Staff stock edits are disabled on the public demo preview." },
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
      { error: "Owner or staff permission required." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = stockAdjustSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid stock adjustment fields.", issues: parsed.error.issues },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { sku, delta, reason, actionKey } = parsed.data;
  const supabase = await createServerSupabaseClient();

  const { data: variant, error: findErr } = await supabase
    .from("variants")
    .select("id, sku, stock")
    .eq("sku", sku)
    .maybeSingle();

  if (findErr || !variant) {
    return NextResponse.json(
      { error: "SKU not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const nextStock = variant.stock + delta;
  if (nextStock < 0) {
    return NextResponse.json(
      { error: "Stock cannot become negative." },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { error: moveErr } = await supabase.from("stock_moves").insert({
    variant_id: variant.id,
    quantity_delta: delta,
    reason,
    action_key: actionKey,
    actor_id: staff.user.id,
  });

  if (moveErr) {
    return NextResponse.json(
      { error: "Could not record stock move (duplicate action key or denied)." },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { data: updated, error: updateErr } = await supabase
    .from("variants")
    .update({ stock: nextStock })
    .eq("id", variant.id)
    .select("sku, stock")
    .single();

  if (updateErr || !updated) {
    return NextResponse.json(
      { error: "Stock update failed." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  revalidatePath("/", "layout");
  revalidatePath("/shop");
  revalidatePath("/products/[slug]", "page");

  return NextResponse.json(
    { sku: updated.sku, stock: updated.stock, actorRole: staff.role },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

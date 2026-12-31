import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const cartMutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add"),
    variantId: z.string().uuid(),
    qty: z.number().int().min(1).max(99),
  }),
  z.object({
    action: z.literal("set"),
    variantId: z.string().uuid(),
    qty: z.number().int().min(0).max(99),
  }),
  z.object({
    action: z.literal("merge"),
    items: z
      .array(
        z.object({
          variantId: z.string().uuid(),
          qty: z.number().int().min(1).max(99),
        }),
      )
      .max(50),
  }),
]);

async function loadUserCart(userId: string) {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("cart_items")
    .select("variant_id, qty")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => ({
    variantId: row.variant_id,
    qty: row.qty,
  }));
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const items = await loadUserCart(user.id);
    return NextResponse.json(
      { items },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load cart." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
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

  const parsed = cartMutationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid cart request." },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const supabase = await createServerSupabaseClient();
  const payload = parsed.data;

  try {
    if (payload.action === "set") {
      if (payload.qty === 0) {
        await supabase
          .from("cart_items")
          .delete()
          .eq("user_id", user.id)
          .eq("variant_id", payload.variantId);
      } else {
        await supabase.from("cart_items").upsert(
          {
            user_id: user.id,
            variant_id: payload.variantId,
            qty: payload.qty,
          },
          { onConflict: "user_id,variant_id" },
        );
      }
    } else if (payload.action === "add") {
      const { data: existing } = await supabase
        .from("cart_items")
        .select("qty")
        .eq("user_id", user.id)
        .eq("variant_id", payload.variantId)
        .maybeSingle();

      const { data: variant } = await supabase
        .from("variants")
        .select("stock")
        .eq("id", payload.variantId)
        .maybeSingle();

      const maxAllowed = variant ? Math.max(1, Math.min(99, variant.stock)) : 99;
      const nextQty = Math.min(
        maxAllowed,
        (existing?.qty ?? 0) + payload.qty,
      );

      await supabase.from("cart_items").upsert(
        {
          user_id: user.id,
          variant_id: payload.variantId,
          qty: nextQty,
        },
        { onConflict: "user_id,variant_id" },
      );
    } else if (payload.action === "merge") {
      if (payload.items.length > 0) {
        const current = await loadUserCart(user.id);
        const currentMap = new Map(current.map((i) => [i.variantId, i.qty]));

        const variantIds = Array.from(
          new Set(payload.items.map((i) => i.variantId)),
        );
        const { data: stockRows } = await supabase
          .from("variants")
          .select("id, stock")
          .in("id", variantIds);
        const stockMap = new Map(
          (stockRows ?? []).map((s) => [s.id, s.stock]),
        );

        const mergedRows: { user_id: string; variant_id: string; qty: number }[] =
          [];
        for (const incoming of payload.items) {
          const stock = stockMap.get(incoming.variantId);
          if (stock == null || stock <= 0) continue;
          const combined = Math.min(
            Math.min(99, stock),
            (currentMap.get(incoming.variantId) ?? 0) + incoming.qty,
          );
          currentMap.set(incoming.variantId, combined);
        }

        for (const [variantId, qty] of currentMap.entries()) {
          if (variantIds.includes(variantId) && qty > 0) {
            mergedRows.push({ user_id: user.id, variant_id: variantId, qty });
          }
        }

        if (mergedRows.length > 0) {
          await supabase
            .from("cart_items")
            .upsert(mergedRows, { onConflict: "user_id,variant_id" });
        }
      }
    }

    const items = await loadUserCart(user.id);
    return NextResponse.json(
      { items },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to update cart." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { searchParams } = new URL(request.url);
  const variantId = searchParams.get("variantId");
  const supabase = await createServerSupabaseClient();

  if (variantId) {
    await supabase
      .from("cart_items")
      .delete()
      .eq("user_id", user.id)
      .eq("variant_id", variantId);
  } else {
    await supabase.from("cart_items").delete().eq("user_id", user.id);
  }

  const items = await loadUserCart(user.id);
  return NextResponse.json(
    { items },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

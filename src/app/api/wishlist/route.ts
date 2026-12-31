import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const wishlistMutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle"),
    productId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("merge"),
    productIds: z.array(z.string().uuid()).max(100),
  }),
]);

async function loadWishlist(userId: string): Promise<string[]> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("wishlist_items")
    .select("product_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => row.product_id);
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
    const productIds = await loadWishlist(user.id);
    return NextResponse.json(
      { productIds },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load wishlist." },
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

  const parsed = wishlistMutationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid wishlist payload." },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const supabase = await createServerSupabaseClient();
  const payload = parsed.data;

  try {
    if (payload.action === "toggle") {
      const { data: existing } = await supabase
        .from("wishlist_items")
        .select("id")
        .eq("user_id", user.id)
        .eq("product_id", payload.productId)
        .maybeSingle();

      if (existing) {
        await supabase
          .from("wishlist_items")
          .delete()
          .eq("user_id", user.id)
          .eq("product_id", payload.productId);
      } else {
        await supabase.from("wishlist_items").upsert(
          { user_id: user.id, product_id: payload.productId },
          { onConflict: "user_id,product_id", ignoreDuplicates: true },
        );
      }
    } else if (payload.action === "merge" && payload.productIds.length > 0) {
      const uniqueIds = Array.from(new Set(payload.productIds));
      await supabase.from("wishlist_items").upsert(
        uniqueIds.map((productId) => ({
          user_id: user.id,
          product_id: productId,
        })),
        { onConflict: "user_id,product_id", ignoreDuplicates: true },
      );
    }

    const productIds = await loadWishlist(user.id);
    return NextResponse.json(
      { productIds },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to update wishlist." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

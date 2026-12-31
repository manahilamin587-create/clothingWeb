import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const returnRequestSchema = z.object({
  reason: z.string().trim().min(3, "Please provide a return reason.").max(500),
  items: z
    .array(
      z.object({
        orderItemId: z.string().uuid(),
        qty: z.number().int().min(1).max(99),
      }),
    )
    .min(1, "Select at least one item to return."),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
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

  const parsed = returnRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide a valid return reason and item quantities." },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("request_return_tx", {
    p_order_id: id,
    p_reason: parsed.data.reason,
    p_items: parsed.data.items,
  });

  if (error) {
    const msg = error.message;
    if (msg.includes("FORBIDDEN")) {
      return NextResponse.json(
        { error: "Not authorized to request a return for this order." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (msg.includes("EXCEEDS_RETURNABLE_QTY")) {
      return NextResponse.json(
        { error: "Requested return quantity exceeds remaining returnable units." },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (msg.includes("RETURN_WINDOW_EXPIRED")) {
      return NextResponse.json(
        { error: "The 7-day demo return window has expired for this order." },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (msg.includes("NOT_DELIVERED")) {
      return NextResponse.json(
        { error: "Only delivered orders are eligible for returns." },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { error: "Unable to submit return request." },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(data, {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, getStaffSession } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const staffOrderActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("pack") }),
  z.object({
    action: z.literal("ship"),
    courier: z.string().trim().min(2, "Courier name is required.").max(80),
    trackingReference: z
      .string()
      .trim()
      .min(3, "Tracking reference is required.")
      .max(120),
  }),
  z.object({ action: z.literal("deliver") }),
  z.object({ action: z.literal("confirm_cod") }),
  z.object({
    action: z.literal("cancel"),
    reason: z.string().trim().min(2).max(200).optional(),
  }),
]);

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

  const parsed = staffOrderActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid order action fields.", issues: parsed.error.issues },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  const payload = parsed.data;

  let rpcRes;
  if (payload.action === "pack") {
    rpcRes = await supabase.rpc("staff_transition_order_tx", {
      p_order_id: id,
      p_next_status: "packed",
    });
  } else if (payload.action === "ship") {
    rpcRes = await supabase.rpc("staff_transition_order_tx", {
      p_order_id: id,
      p_next_status: "shipped",
      p_courier: payload.courier,
      p_tracking_reference: payload.trackingReference,
    });
  } else if (payload.action === "deliver") {
    rpcRes = await supabase.rpc("staff_transition_order_tx", {
      p_order_id: id,
      p_next_status: "delivered",
    });
  } else if (payload.action === "confirm_cod") {
    rpcRes = await supabase.rpc("staff_confirm_cod_payment_tx", {
      p_order_id: id,
    });
  } else {
    rpcRes = await supabase.rpc("cancel_order_tx", {
      p_order_id: id,
      p_reason: payload.reason ?? "Cancelled by staff",
    });
  }

  if (rpcRes.error) {
    const msg = rpcRes.error.message;
    if (
      msg.includes("UNPAID_ONLINE_CANNOT_FULFILL") ||
      msg.includes("UNPAID_ONLINE_CANNOT_SHIP")
    ) {
      return NextResponse.json(
        {
          error:
            "Unpaid online orders cannot be packed or shipped until payment is confirmed.",
        },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (msg.includes("EXPIRED_HOLD_CANNOT_FULFILL")) {
      return NextResponse.json(
        {
          error:
            "This expired unpaid online reservation cannot be fulfilled.",
        },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (msg.includes("TRACKING_REQUIRED")) {
      return NextResponse.json(
        { error: "Courier and tracking reference are required before shipping." },
        { status: 422, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (msg.includes("CANNOT_CANCEL_SHIPPED")) {
      return NextResponse.json(
        { error: "Shipped orders must go through returns instead of cancellation." },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { error: "Order update failed (invalid state transition)." },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Kick outbox for dispatch/cancel notifications via staff-gated worker sweep
  if (payload.action === "ship" || payload.action === "cancel") {
    try {
      await supabase.rpc("staff_run_worker_sweep_tx");
    } catch {}
  }

  return NextResponse.json(rpcRes.data, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

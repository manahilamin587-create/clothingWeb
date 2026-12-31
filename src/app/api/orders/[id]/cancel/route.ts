import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import {
  createServiceRoleSupabaseClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const cancelSchema = z.object({
  reason: z.string().trim().min(2).max(200).optional(),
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

  const { id } = await context.params;
  let reason = "Cancelled before dispatch";
  try {
    const body = await request.json();
    const parsed = cancelSchema.safeParse(body);
    if (parsed.success && parsed.data.reason) {
      reason = parsed.data.reason;
    }
  } catch {
    // Empty body allowed
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("cancel_order_tx", {
    p_order_id: id,
    p_reason: reason,
  });

  if (error) {
    const msg = error.message;
    if (msg.includes("FORBIDDEN")) {
      return NextResponse.json(
        { error: "You do not have permission to cancel this order." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (msg.includes("ORDER_NOT_FOUND")) {
      return NextResponse.json(
        { error: "Order not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (msg.includes("CANNOT_CANCEL_SHIPPED")) {
      return NextResponse.json(
        {
          error:
            "Shipped or delivered orders cannot be cancelled. Please submit a return request instead.",
        },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { error: "Unable to cancel order right now." },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Kick outbox for cancellation notification via server-only service role (Task 5.3)
  if (hasServiceRoleKey()) {
    try {
      const adminSupabase = createServiceRoleSupabaseClient();
      await adminSupabase.rpc("process_outbox_batch_tx", {
        p_limit: 5,
        p_simulate_failure: false,
      });
    } catch {}
  }

  return NextResponse.json(data, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

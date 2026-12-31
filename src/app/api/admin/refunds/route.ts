import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, getStaffSession } from "@/lib/auth";
import { verifySameOrigin } from "@/lib/request-guard";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const refundActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("record"),
    orderId: z.string().uuid(),
    amountPkr: z.number().int().positive().max(10_000_000),
    reason: z.string().trim().min(3).max(240),
    reconcile: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("reconcile"),
    refundId: z.string().uuid(),
  }),
]);

export async function POST(request: Request) {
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

  const parsed = refundActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid refund fields.", issues: parsed.error.issues },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const supabase = await createServerSupabaseClient();
  const payload = parsed.data;

  const rpcRes =
    payload.action === "record"
      ? await supabase.rpc("staff_record_refund_tx", {
          p_order_id: payload.orderId,
          p_amount_pkr: payload.amountPkr,
          p_reason: payload.reason,
          p_reconcile: payload.reconcile,
        })
      : await supabase.rpc("staff_reconcile_refund_tx", {
          p_refund_id: payload.refundId,
        });

  if (rpcRes.error) {
    const msg = rpcRes.error.message;
    if (msg.includes("ORDER_NOT_PAID")) {
      return NextResponse.json(
        { error: "Cannot record a refund on an unpaid order." },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (msg.includes("REFUND_EXCEEDS_PAID")) {
      return NextResponse.json(
        { error: "Total refunds cannot exceed the paid order total." },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { error: "Unable to process refund right now." },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(rpcRes.data, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

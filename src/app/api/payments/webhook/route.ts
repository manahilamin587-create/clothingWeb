import { NextResponse } from "next/server";
import { simulatorPaymentAdapter } from "@/lib/payments";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Verified payment event webhook receiver (Task 3.8).
 * Rejects unsigned/invalid payloads before touching order or stock state.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-loom-payment-signature");

  const verified = simulatorPaymentAdapter.verifyEvent(rawBody, signature);
  if (!verified) {
    return NextResponse.json(
      { error: "Invalid or unverified payment event signature." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("process_payment_event_tx", {
    p_provider: verified.provider,
    p_provider_event_id: verified.eventId,
    p_provider_ref: verified.providerRef,
    p_event_type: verified.eventType,
    p_amount_pkr: verified.amountPkr,
    p_currency: verified.currency,
    p_raw_payload: verified,
  });

  if (error) {
    const status = error.message.includes("ATTEMPT_NOT_FOUND") ? 404 : 409;
    return NextResponse.json(
      { error: "Unable to process payment event." },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(data, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

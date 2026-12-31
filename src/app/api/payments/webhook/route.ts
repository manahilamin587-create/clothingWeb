import { NextResponse } from "next/server";
import { simulatorPaymentAdapter } from "@/lib/payments";
import {
  createServiceRoleSupabaseClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";

/**
 * Verified payment event webhook receiver (Tasks 3.8 & 5.3).
 * Rejects unsigned/invalid payloads before touching order or stock state,
 * and executes privileged payment mutation strictly via the server-only service role.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-loom-payment-signature");

  let verified = null;
  try {
    verified = simulatorPaymentAdapter.verifyEvent(rawBody, signature);
  } catch {
    return NextResponse.json(
      { error: "Payment verification secret is not configured on the server." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!verified) {
    return NextResponse.json(
      { error: "Invalid or unverified payment event signature." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!hasServiceRoleKey()) {
    return NextResponse.json(
      { error: "Trusted payment backend credentials are not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const adminSupabase = createServiceRoleSupabaseClient();
  const { data, error } = await adminSupabase.rpc("process_payment_event_tx", {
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

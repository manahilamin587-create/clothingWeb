import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, getStaffSession } from "@/lib/auth";
import {
  getExistingGuestSessionId,
  isSimulatorAllowed,
} from "@/lib/checkout-security";
import { simulatorPaymentAdapter } from "@/lib/payments";
import { verifySameOrigin } from "@/lib/request-guard";
import {
  createServiceRoleSupabaseClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";

const simulatorTriggerSchema = z.object({
  providerRef: z.string().trim().min(6).max(120),
  outcome: z.enum(["succeeded", "declined", "cancelled", "timed_out"]),
  eventId: z.string().trim().min(6).max(120).optional(),
});

/**
 * Isolated local/demo server-side payment simulator trigger (Tasks 3.7 & 5.3).
 * - Disabled outside approved test/demo environments.
 * - Binds action ownership to the current guest session, authenticated buyer, or staff.
 * - Derives amount & currency strictly from the stored order (never trusts browser totals).
 * - Executes payment mutation via the server-only service role after HMAC verification.
 */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin payment request rejected." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!isSimulatorAllowed()) {
    return NextResponse.json(
      { error: "Payment simulator is disabled outside approved demo environments." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!hasServiceRoleKey()) {
    return NextResponse.json(
      { error: "Trusted payment simulator backend credentials are not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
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

  const parsed = simulatorTriggerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid simulator request." },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const [user, staff, guestSessionId] = await Promise.all([
    getCurrentUser(),
    getStaffSession(),
    getExistingGuestSessionId(),
  ]);

  const adminSupabase = createServiceRoleSupabaseClient();

  // Look up stored payment attempt & order to verify ownership AND authoritative stored total
  const { data: attempt, error: attemptErr } = await adminSupabase
    .from("payment_attempts")
    .select(
      "id, provider_ref, amount_pkr, currency, order_id, orders!inner(id, user_id, guest_session_id, total_pkr, currency)",
    )
    .eq("provider_ref", parsed.data.providerRef)
    .eq("provider", "simulator")
    .maybeSingle();

  if (attemptErr || !attempt) {
    return NextResponse.json(
      { error: "Payment reference not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const orderRow = Array.isArray(attempt.orders)
    ? attempt.orders[0]
    : attempt.orders;

  const isOwner =
    Boolean(staff) ||
    (Boolean(user) && orderRow?.user_id === user?.id) ||
    (Boolean(guestSessionId) &&
      orderRow?.guest_session_id === guestSessionId);

  if (!isOwner) {
    return NextResponse.json(
      { error: "You are not authorized to act on this test payment session." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  let signed;
  try {
    signed = simulatorPaymentAdapter.buildSignedFixtureEvent({
      providerRef: attempt.provider_ref,
      eventType: parsed.data.outcome,
      amountPkr: orderRow.total_pkr,
      currency: orderRow.currency,
      eventId: parsed.data.eventId,
    });
  } catch {
    return NextResponse.json(
      { error: "Server signing secret is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const verified = simulatorPaymentAdapter.verifyEvent(
    signed.rawBody,
    signed.signature,
  );
  if (!verified) {
    return NextResponse.json(
      { error: "Internal simulator verification failed." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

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
    return NextResponse.json(
      { error: "Payment attempt could not be processed." },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      simulated: true,
      eventId: verified.eventId,
      ...(data as Record<string, unknown>),
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

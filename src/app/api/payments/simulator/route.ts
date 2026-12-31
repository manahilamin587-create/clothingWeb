import { NextResponse } from "next/server";
import { z } from "zod";
import { isSimulatorAllowed } from "@/lib/checkout-security";
import { simulatorPaymentAdapter } from "@/lib/payments";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const simulatorTriggerSchema = z.object({
  providerRef: z.string().trim().min(6).max(120),
  outcome: z.enum(["succeeded", "declined", "cancelled", "timed_out"]),
  amountPkr: z.number().int().nonnegative(),
  currency: z.string().trim().min(3).max(6).default("PKR"),
  eventId: z.string().trim().min(6).max(120).optional(),
});

/**
 * Isolated local/demo server-side payment simulator trigger (Task 3.7).
 * Produces a cryptographically signed event and executes the exact same
 * verification + transaction path as a real provider webhook.
 */
export async function POST(request: Request) {
  if (!isSimulatorAllowed()) {
    return NextResponse.json(
      { error: "Payment simulator is disabled in production." },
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

  const parsed = simulatorTriggerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid simulator request." },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const signed = simulatorPaymentAdapter.buildSignedFixtureEvent({
    providerRef: parsed.data.providerRef,
    eventType: parsed.data.outcome,
    amountPkr: parsed.data.amountPkr,
    currency: parsed.data.currency,
    eventId: parsed.data.eventId,
  });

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

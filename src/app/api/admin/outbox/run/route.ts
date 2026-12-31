import { NextResponse } from "next/server";
import { getCurrentUser, getStaffSession } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST() {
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

  const supabase = await createServerSupabaseClient();
  const [outboxRes, holdsRes] = await Promise.all([
    supabase.rpc("process_outbox_batch_tx", {
      p_limit: 50,
      p_simulate_failure: false,
    }),
    supabase.rpc("release_expired_holds_tx"),
  ]);

  if (outboxRes.error || holdsRes.error) {
    return NextResponse.json(
      { error: "Background worker sweep failed." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      outbox: outboxRes.data,
      releasedExpiredHolds: holdsRes.data,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

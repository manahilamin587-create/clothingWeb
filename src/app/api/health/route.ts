import { NextResponse } from "next/server";
import { isPublicDemoStrict } from "@/lib/request-guard";
import { fetchStoreSettings } from "@/lib/store-settings";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Public operational health endpoint (Task 4.10).
 * Verifies live database connectivity without exposing secrets or PII.
 */
export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const [{ count, error }, settings] = await Promise.all([
      supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("status", "published"),
      fetchStoreSettings(),
    ]);

    if (error) {
      return NextResponse.json(
        {
          status: "degraded",
          db: "error",
          timestamp: new Date().toISOString(),
        },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(
      {
        status: "ok",
        db: "connected",
        publishedProducts: count ?? 0,
        demoMode: process.env.NEXT_PUBLIC_DEMO_MODE !== "false",
        publicDemoStrict: isPublicDemoStrict(),
        checkoutPaused: settings.checkout_paused,
        timestamp: new Date().toISOString(),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      {
        status: "error",
        db: "unreachable",
        timestamp: new Date().toISOString(),
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

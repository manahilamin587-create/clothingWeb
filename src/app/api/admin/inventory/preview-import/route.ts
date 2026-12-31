import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, getStaffSession } from "@/lib/auth";
import { previewInventoryCsv } from "@/lib/inventory-import";
import { verifySameOrigin } from "@/lib/request-guard";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const importPreviewSchema = z.object({
  csvText: z.string().min(5).max(500_000),
});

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

  const parsed = importPreviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide CSV text to run a preview check." },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data: variants } = await supabase.from("variants").select("sku");
  const existingSkus = new Set((variants ?? []).map((v) => v.sku.toUpperCase()));

  const preview = previewInventoryCsv(parsed.data.csvText, existingSkus);

  return NextResponse.json(preview, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

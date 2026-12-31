import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, getStaffSession } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const staffReturnSchema = z.object({
  action: z.enum(["approve", "decline", "receive_and_complete"]),
  itemConditions: z
    .array(
      z.object({
        returnItemId: z.string().uuid(),
        condition: z.enum(["resellable", "damaged"]),
      }),
    )
    .optional(),
  staffNotes: z.string().trim().max(500).optional(),
  refundAmountPkr: z.number().int().nonnegative().optional().nullable(),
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

  const parsed = staffReturnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid return processing fields." },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("staff_process_return_tx", {
    p_return_id: id,
    p_action: parsed.data.action,
    p_item_conditions: parsed.data.itemConditions ?? [],
    p_staff_notes: parsed.data.staffNotes ?? "",
    p_refund_amount_pkr: parsed.data.refundAmountPkr ?? null,
  });

  if (error) {
    return NextResponse.json(
      { error: "Unable to process return request." },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(data, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

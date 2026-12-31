import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, getStaffSession } from "@/lib/auth";
import { isPublicDemoStrict, verifySameOrigin } from "@/lib/request-guard";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const settingsActionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("shipping_rule"),
    city: z.string().trim().min(2).max(60),
    feePkr: z.number().int().min(0).max(50000),
    freeThresholdPkr: z.number().int().min(0).max(500000),
    estimatedDays: z.string().trim().min(2).max(60),
    enabled: z.boolean(),
  }),
  z.object({
    kind: z.literal("coupon"),
    code: z
      .string()
      .trim()
      .min(3)
      .max(32)
      .regex(/^[A-Za-z0-9_-]+$/),
    percentage: z.number().int().min(1).max(90),
    startsAtUtc: z.string().datetime(),
    endsAtUtc: z.string().datetime().nullable(),
    enabled: z.boolean(),
  }),
  z.object({
    kind: z.literal("store_copy"),
    announcementBar: z.string().trim().min(3).max(160),
    heroKicker: z.string().trim().min(3).max(100),
    heroTitle: z.string().trim().min(3).max(120),
    heroSubtitle: z.string().trim().min(3).max(140),
    heroBody: z.string().trim().min(10).max(600),
    checkoutPaused: z.boolean(),
    checkoutPauseReason: z.string().trim().max(240),
  }),
]);

export async function PATCH(request: Request) {
  if (isPublicDemoStrict()) {
    return NextResponse.json(
      { error: "Staff edits are disabled on the public demo preview." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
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

  const parsed = settingsActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid settings fields.", issues: parsed.error.issues },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const supabase = await createServerSupabaseClient();
  const payload = parsed.data;

  if (payload.kind === "shipping_rule") {
    const { data: rule, error } = await supabase
      .from("shipping_rules")
      .upsert(
        {
          city: payload.city,
          fee_pkr: payload.feePkr,
          free_threshold_pkr: payload.freeThresholdPkr,
          estimated_days: payload.estimatedDays,
          enabled: payload.enabled,
        },
        { onConflict: "city" },
      )
      .select("*")
      .single();

    if (error || !rule) {
      return NextResponse.json(
        { error: "Could not save shipping rule." },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    await supabase.from("audit_logs").insert({
      actor_id: staff.user.id,
      action: "shipping_rule_updated",
      entity_type: "shipping_rule",
      entity_id: rule.city,
      details: {
        feePkr: rule.fee_pkr,
        freeThresholdPkr: rule.free_threshold_pkr,
        enabled: rule.enabled,
      },
    });

    revalidateTag("store-rules", "max");
    revalidatePath("/", "layout");
    revalidatePath("/shipping");
    revalidatePath("/products/[slug]", "page");

    return NextResponse.json(
      { ok: true, rule },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (payload.kind === "coupon") {
    const normalizedCode = payload.code.toUpperCase();
    const { data: coupon, error } = await supabase
      .from("coupons")
      .upsert(
        {
          code: normalizedCode,
          percentage: payload.percentage,
          starts_at: payload.startsAtUtc,
          ends_at: payload.endsAtUtc,
          enabled: payload.enabled,
        },
        { onConflict: "code" },
      )
      .select("*")
      .single();

    if (error || !coupon) {
      return NextResponse.json(
        { error: "Could not save promo code." },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    await supabase.from("audit_logs").insert({
      actor_id: staff.user.id,
      action: "coupon_updated",
      entity_type: "coupon",
      entity_id: coupon.code,
      details: {
        percentage: coupon.percentage,
        startsAt: coupon.starts_at,
        endsAt: coupon.ends_at,
        enabled: coupon.enabled,
      },
    });

    revalidateTag("store-rules", "max");
    revalidatePath("/", "layout");
    revalidatePath("/shop");

    return NextResponse.json(
      { ok: true, coupon },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { data: settings, error } = await supabase
    .from("store_settings")
    .upsert(
      {
        id: "default",
        announcement_bar: payload.announcementBar,
        hero_kicker: payload.heroKicker,
        hero_title: payload.heroTitle,
        hero_subtitle: payload.heroSubtitle,
        hero_body: payload.heroBody,
        checkout_paused: payload.checkoutPaused,
        checkout_pause_reason: payload.checkoutPauseReason,
        updated_by: staff.user.id,
      },
      { onConflict: "id" },
    )
    .select("*")
    .single();

  if (error || !settings) {
    return NextResponse.json(
      { error: "Could not save store settings." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  await supabase.from("audit_logs").insert({
    actor_id: staff.user.id,
    action: "store_settings_updated",
    entity_type: "store_settings",
    entity_id: "default",
    details: {
      checkoutPaused: settings.checkout_paused,
      heroTitle: settings.hero_title,
    },
  });

  revalidatePath("/", "layout");

  return NextResponse.json(
    { ok: true, settings },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

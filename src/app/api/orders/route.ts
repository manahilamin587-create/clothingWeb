import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import {
  computeCheckoutFingerprint,
  generateTrackingToken,
  getExistingGuestSessionId,
  getOrCreateGuestSessionId,
  GUEST_SESSION_COOKIE,
} from "@/lib/checkout-security";
import { simulatorPaymentAdapter } from "@/lib/payments";
import { SUPPORTED_DEMO_CITIES } from "@/lib/pricing";
import {
  checkRateLimit,
  getClientIp,
  isApprovedPublicDemoIdentity,
  isPublicDemoStrict,
  verifySameOrigin,
} from "@/lib/request-guard";
import { fetchStoreSettingsStrict } from "@/lib/store-settings";
import {
  createServiceRoleSupabaseClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const placeOrderSchema = z.object({
  attemptKey: z.string().trim().min(6).max(120),
  items: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        qty: z.number().int().min(1).max(99),
      }),
    )
    .min(1, "Your bag is empty.")
    .max(50),
  buyerName: z
    .string()
    .trim()
    .min(2, "Please enter your full name.")
    .max(120),
  buyerEmail: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .max(160),
  buyerPhone: z
    .string()
    .trim()
    .min(7, "Please enter a valid phone number.")
    .max(30),
  shippingAddress: z
    .string()
    .trim()
    .min(5, "Please enter your street delivery address.")
    .max(300),
  city: z.string().trim().min(2, "Please choose a delivery city.").max(60),
  couponCode: z.string().trim().max(40).optional().nullable(),
  paymentMethod: z.enum(["cod", "online_sim"]),
  expectedTotalPkr: z.number().int().nonnegative().optional().nullable(),
  skipOutboxKick: z.boolean().optional(),
});

function mapDbErrorToResponse(message: string) {
  if (message.includes("UNSUPPORTED_CITY:")) {
    return NextResponse.json(
      {
        code: "UNSUPPORTED_CITY",
        error:
          "Delivery is currently supported in Lahore, Karachi, and Islamabad only.",
      },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (
    message.includes("INSUFFICIENT_STOCK:") ||
    message.includes("UNAVAILABLE_VARIANT:")
  ) {
    return NextResponse.json(
      {
        code: "INSUFFICIENT_STOCK",
        error:
          "One or more items in your bag just ran low or sold out. Please review your bag.",
      },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (message.includes("STALE_QUOTE:")) {
    return NextResponse.json(
      {
        code: "STALE_QUOTE",
        error:
          "Your order total changed since your last quote. Review the updated summary before placing your order.",
      },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (
    message.includes("COUPON_EXPIRED:") ||
    message.includes("COUPON_INVALID:")
  ) {
    return NextResponse.json(
      {
        code: "COUPON_INVALID",
        error:
          "The promo code is no longer valid or has expired. Review the updated total.",
      },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (message.includes("GUEST_SESSION_REQUIRED:")) {
    return NextResponse.json(
      {
        code: "SESSION_REQUIRED",
        error:
          "Your checkout session could not be confirmed. Enable cookies and try placing your order again — your bag is safe.",
      },
      { status: 428, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (message.includes("CHECKOUT_PAUSED:")) {
    return NextResponse.json(
      {
        code: "CHECKOUT_PAUSED",
        error:
          "Checkout is temporarily paused for maintenance. Your bag has been preserved.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (message.includes("ATTEMPT_CONFLICT:")) {
    return NextResponse.json(
      {
        code: "ATTEMPT_CONFLICT",
        error:
          "This checkout attempt key was already used for a different request. Refresh and try again.",
      },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(
    {
      code: "ORDER_FAILED",
      error: "Unable to place your order right now. Your bag has been preserved.",
    },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { code: "FORBIDDEN_ORIGIN", error: "Cross-origin checkout request rejected." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(`orders:${ip}`, 40, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        code: "RATE_LIMITED",
        error: "Too many checkout requests in a short period. Please wait a moment and try again.",
      },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    );
  }

  const settingsRes = await fetchStoreSettingsStrict();
  if (!settingsRes.ok) {
    return NextResponse.json(
      {
        code: "SETTINGS_UNAVAILABLE",
        error:
          "Store availability could not be confirmed right now. Your bag has been preserved — please try again shortly.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  const settings = settingsRes.settings;
  if (settings.checkout_paused) {
    return NextResponse.json(
      {
        code: "CHECKOUT_PAUSED",
        error:
          settings.checkout_pause_reason ||
          "Checkout is temporarily paused for maintenance. Your bag has been preserved.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = placeOrderSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return NextResponse.json(
      {
        code: "VALIDATION_ERROR",
        error: "Please fix the highlighted checkout fields.",
        fieldErrors,
      },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const data = parsed.data;
  if (isPublicDemoStrict() && !isApprovedPublicDemoIdentity(data)) {
    return NextResponse.json(
      {
        code: "PUBLIC_DEMO_SYNTHETIC_ONLY",
        error:
          "Public demo mode does not accept personal contact or address data. Use the built-in sample demo buyer details instead.",
        fieldErrors: {
          buyerEmail: "Use the fixed sample demo identity on the public preview.",
        },
      },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const supportedMatch = SUPPORTED_DEMO_CITIES.find(
    (c) => c.toLowerCase() === data.city.toLowerCase(),
  );
  if (!supportedMatch) {
    return NextResponse.json(
      {
        code: "UNSUPPORTED_CITY",
        error: `Sorry, demo delivery is available in ${SUPPORTED_DEMO_CITIES.join(", ")} only. "${data.city}" is not currently supported.`,
        fieldErrors: {
          city: `Choose one of: ${SUPPORTED_DEMO_CITIES.join(", ")}.`,
        },
      },
      { status: 422, headers: { "Cache-Control": "no-store" } },
    );
  }

  const user = await getCurrentUser();
  let guestSessionId: string | null = null;

  if (!user) {
    guestSessionId = await getExistingGuestSessionId();
    if (!guestSessionId) {
      // Establish cookie now without committing an unrecoverable first order!
      const fresh = await getOrCreateGuestSessionId();
      const isHttps =
        request.headers.get("x-forwarded-proto") === "https" ||
        request.url.startsWith("https://");
      const sessionResp = NextResponse.json(
        {
          code: "SESSION_REQUIRED",
          error:
            "Your browser checkout session was initialized. Please ensure cookies are enabled and tap Place Order again — your bag has been preserved.",
        },
        { status: 428, headers: { "Cache-Control": "no-store" } },
      );
      sessionResp.cookies.set(GUEST_SESSION_COOKIE, fresh.sessionId, {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
      return sessionResp;
    }
  }

  const scopeKey = user ? `user:${user.id}` : `guest:${guestSessionId!}`;

  const fingerprint = computeCheckoutFingerprint({
    items: data.items,
    buyerName: data.buyerName,
    buyerEmail: data.buyerEmail,
    buyerPhone: data.buyerPhone,
    shippingAddress: data.shippingAddress,
    city: supportedMatch,
    couponCode: data.couponCode ?? "",
    paymentMethod: data.paymentMethod,
  });

  const { rawToken, digest } = generateTrackingToken();
  const supabase = await createServerSupabaseClient();

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "place_order_tx",
    {
      p_scope_key: scopeKey,
      p_attempt_key: data.attemptKey,
      p_request_fingerprint: fingerprint,
      p_items: data.items,
      p_buyer_name: data.buyerName,
      p_buyer_email: data.buyerEmail,
      p_buyer_phone: data.buyerPhone,
      p_shipping_address: data.shippingAddress,
      p_city: supportedMatch,
      p_coupon_code: data.couponCode ?? "",
      p_payment_method: data.paymentMethod,
      p_expected_total_pkr: data.expectedTotalPkr ?? null,
      p_tracking_token_digest: digest,
      p_guest_session_id: guestSessionId,
    },
  );

  if (rpcError || !rpcData) {
    return mapDbErrorToResponse(rpcError?.message ?? "ORDER_FAILED");
  }

  const committed = rpcData as {
    replayed: boolean;
    orderId: string;
    orderNumber: string;
    subtotalPkr: number;
    discountPkr: number;
    deliveryFeePkr: number;
    totalPkr: number;
    currency: string;
    paymentMethod: "cod" | "online_sim";
    paymentStatus: string;
    fulfillmentStatus: string;
    estimatedDays: string;
    providerRef: string | null;
  };

  // Post-commit best-effort outbox worker kick via server-only service role (Task 5.3)
  if (!committed.replayed && !data.skipOutboxKick && hasServiceRoleKey()) {
    try {
      const adminSupabase = createServiceRoleSupabaseClient();
      await adminSupabase.rpc("process_outbox_batch_tx", {
        p_limit: 5,
        p_simulate_failure: false,
      });
    } catch {
      // Outbox job remains safely pending in DB for scheduled worker sweep
    }
  }

  let paymentRedirectUrl: string | null = null;
  if (committed.paymentMethod === "online_sim" && committed.providerRef) {
    paymentRedirectUrl = simulatorPaymentAdapter.startSession({
      providerRef: committed.providerRef,
      orderNumber: committed.orderNumber,
      amountPkr: committed.totalPkr,
    }).redirectUrl;
  }

  // Return authorized trackingToken/trackingUrl on BOTH initial commit AND exact authorized replay!
  // (Different browsers have a different HttpOnly guest session and can never hit this replay path.)
  const status = committed.replayed ? 200 : 201;
  return NextResponse.json(
    {
      ...committed,
      trackingToken: rawToken,
      trackingUrl: `/track/${rawToken}`,
      paymentRedirectUrl,
    },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

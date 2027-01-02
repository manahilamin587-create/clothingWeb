import { describe, expect, it } from "vitest";
import { calculateOrderPricing } from "@/lib/pricing";
import {
  getPublicDemoBuyerForCity,
  isApprovedPublicDemoIdentity,
  isPublicDemoStrict,
  normalizeSupportedCity,
  PUBLIC_DEMO_BUYER,
  PUBLIC_DEMO_PROFILES,
  resolveCheckoutBuyerValues,
} from "@/lib/request-guard";
import { getSiteOrigin } from "@/lib/site-url";
import { summarizePublicRules } from "@/lib/store-rules";

describe("Phase 5 dynamic store rules & banners (Task 5.5)", () => {
  it("formats uniform shipping fees cleanly and falls back when cities differ", () => {
    const uniform = summarizePublicRules(
      [
        { city: "Lahore", feePkr: 250, freeThresholdPkr: 7000, estimatedDays: "1-2 days" },
        { city: "Karachi", feePkr: 250, freeThresholdPkr: 7000, estimatedDays: "3-4 days" },
      ],
      [{ code: "WELCOME10", percentage: 10 }],
    );
    expect(uniform.deliverySummary).toBe("PKR 250 delivery · Free at PKR 7,000+");
    expect(uniform.activePromo?.code).toBe("WELCOME10");

    const differing = summarizePublicRules(
      [
        { city: "Lahore", feePkr: 200, freeThresholdPkr: 6000, estimatedDays: "1-2 days" },
        { city: "Karachi", feePkr: 350, freeThresholdPkr: 8000, estimatedDays: "3-4 days" },
      ],
      [],
    );
    expect(differing.deliverySummary).toBe("Delivery calculated at checkout");
    expect(differing.activePromo).toBeNull();
  });
});

describe("Phase 5 strict public demo identity guard (Task 5.9 / T18)", () => {
  it("accepts all three approved city fictional demo profiles and rejects mismatched city/address or real PII", () => {
    expect(isApprovedPublicDemoIdentity(PUBLIC_DEMO_PROFILES.Lahore)).toBe(true);
    expect(isApprovedPublicDemoIdentity(PUBLIC_DEMO_PROFILES.Karachi)).toBe(true);
    expect(isApprovedPublicDemoIdentity(PUBLIC_DEMO_PROFILES.Islamabad)).toBe(true);

    // Mismatched city + address (Karachi city with Lahore street address) must be rejected
    expect(
      isApprovedPublicDemoIdentity({
        ...PUBLIC_DEMO_PROFILES.Lahore,
        city: "Karachi",
      }),
    ).toBe(false);

    // Unsupported city must be rejected
    expect(
      isApprovedPublicDemoIdentity({
        ...PUBLIC_DEMO_PROFILES.Lahore,
        city: "Quetta",
      }),
    ).toBe(false);

    // Real name, phone, or address with synthetic email must still be rejected!
    expect(
      isApprovedPublicDemoIdentity({
        ...PUBLIC_DEMO_BUYER,
        buyerName: "Real Visitor Name",
      }),
    ).toBe(false);

    expect(
      isApprovedPublicDemoIdentity({
        ...PUBLIC_DEMO_BUYER,
        buyerPhone: "0321-9876543",
      }),
    ).toBe(false);

    expect(
      isApprovedPublicDemoIdentity({
        ...PUBLIC_DEMO_BUYER,
        shippingAddress: "Real Home Street 42",
      }),
    ).toBe(false);
  });

  it("synchronizes strict public demo buyer address with selected delivery city while stripping real PII", () => {
    const karachiResolved = resolveCheckoutBuyerValues(true, {
      buyerName: "Real Visitor Name",
      buyerEmail: "real.visitor@gmail.com",
      buyerPhone: "0321-9876543",
      shippingAddress: "Real Private House 99",
      city: "Karachi",
    });

    expect(karachiResolved).toEqual(PUBLIC_DEMO_PROFILES.Karachi);
    expect(isApprovedPublicDemoIdentity(karachiResolved)).toBe(true);

    const islamabadResolved = resolveCheckoutBuyerValues(true, {
      buyerName: "Another Visitor",
      city: "islamabad",
    });
    expect(islamabadResolved).toEqual(PUBLIC_DEMO_PROFILES.Islamabad);
    expect(isApprovedPublicDemoIdentity(islamabadResolved)).toBe(true);

    // Unsupported city safely falls back to Lahore fictional profile
    expect(normalizeSupportedCity("Quetta")).toBe("Lahore");
    expect(getPublicDemoBuyerForCity("Quetta")).toEqual(PUBLIC_DEMO_PROFILES.Lahore);
  });

  it("calculates WELCOME10 discount, city shipping fees, and PKR 7,000 free shipping threshold consistently", () => {
    const coupon = {
      code: "WELCOME10",
      percentage: 10,
      startsAt: "2025-01-01T00:00:00Z",
      endsAt: null,
      enabled: true,
    };
    const karachiRule = {
      city: "Karachi",
      feePkr: 250,
      freeThresholdPkr: 7000,
      estimatedDays: "3-4 business days",
      enabled: true,
    };

    const belowThreshold = calculateOrderPricing({
      lines: [{ variantId: "v1", unitPricePkr: 3200, qty: 2 }],
      requestedCouponCode: "WELCOME10",
      couponRule: coupon,
      shippingRule: karachiRule,
    });
    expect(belowThreshold.subtotalPkr).toBe(6400);
    expect(belowThreshold.discountPkr).toBe(640);
    expect(belowThreshold.deliveryFeePkr).toBe(250);
    expect(belowThreshold.totalPkr).toBe(6010);

    const qualifiesFree = calculateOrderPricing({
      lines: [{ variantId: "v1", unitPricePkr: 4000, qty: 2 }],
      requestedCouponCode: "WELCOME10",
      couponRule: coupon,
      shippingRule: karachiRule,
    });
    expect(qualifiesFree.subtotalPkr).toBe(8000);
    expect(qualifiesFree.discountPkr).toBe(800);
    expect(qualifiesFree.discountedSubtotalPkr).toBe(7200);
    expect(qualifiesFree.deliveryFeePkr).toBe(0);
    expect(qualifiesFree.totalPkr).toBe(7200);
  });

  it("preserves editable customer details when strict public demo mode is disabled", () => {
    const custom = {
      buyerName: "Sana Test",
      buyerEmail: "sana@loomdemo.test",
      buyerPhone: "0300-1112233",
      shippingAddress: "House 14, Gulberg III",
      city: "Karachi",
    };

    expect(resolveCheckoutBuyerValues(false, custom)).toEqual(custom);
    expect(resolveCheckoutBuyerValues(false, {}).city).toBe("Lahore");
  });

  it("detects NEXT_PUBLIC_PUBLIC_DEMO_STRICT flag accurately", () => {
    const prev = process.env.NEXT_PUBLIC_PUBLIC_DEMO_STRICT;
    try {
      process.env.NEXT_PUBLIC_PUBLIC_DEMO_STRICT = "true";
      expect(isPublicDemoStrict()).toBe(true);

      process.env.NEXT_PUBLIC_PUBLIC_DEMO_STRICT = "false";
      expect(isPublicDemoStrict()).toBe(false);

      delete process.env.NEXT_PUBLIC_PUBLIC_DEMO_STRICT;
      expect(isPublicDemoStrict()).toBe(false);
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_PUBLIC_DEMO_STRICT;
      else process.env.NEXT_PUBLIC_PUBLIC_DEMO_STRICT = prev;
    }
  });
});

describe("Deployment URL origin resolution (Vercel readiness)", () => {
  it("prefers NEXT_PUBLIC_APP_URL, falls back to VERCEL_PROJECT_PRODUCTION_URL / VERCEL_URL, and avoids trailing slashes", () => {
    const prevApp = process.env.NEXT_PUBLIC_APP_URL;
    const prevProd = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    const prevUrl = process.env.VERCEL_URL;
    try {
      process.env.NEXT_PUBLIC_APP_URL = "https://loomandpetal.vercel.app/";
      expect(getSiteOrigin()).toBe("https://loomandpetal.vercel.app");

      delete process.env.NEXT_PUBLIC_APP_URL;
      process.env.VERCEL_PROJECT_PRODUCTION_URL = "loom-store.vercel.app";
      expect(getSiteOrigin()).toBe("https://loom-store.vercel.app");

      delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
      process.env.VERCEL_URL = "loom-store-git-main.vercel.app";
      expect(getSiteOrigin()).toBe("https://loom-store-git-main.vercel.app");

      delete process.env.VERCEL_URL;
      expect(getSiteOrigin()).toBe("http://127.0.0.1:3100");
    } finally {
      if (prevApp === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
      else process.env.NEXT_PUBLIC_APP_URL = prevApp;
      if (prevProd === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
      else process.env.VERCEL_PROJECT_PRODUCTION_URL = prevProd;
      if (prevUrl === undefined) delete process.env.VERCEL_URL;
      else process.env.VERCEL_URL = prevUrl;
    }
  });
});

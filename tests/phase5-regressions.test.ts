import { describe, expect, it } from "vitest";
import {
  isApprovedPublicDemoIdentity,
  isPublicDemoStrict,
  PUBLIC_DEMO_BUYER,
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
  it("accepts only the canonical synthetic demo buyer identity and rejects real visitor PII", () => {
    expect(isApprovedPublicDemoIdentity(PUBLIC_DEMO_BUYER)).toBe(true);

    // Real name or real phone with synthetic email must still be rejected!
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

  it("forces PUBLIC_DEMO_BUYER in strict public demo checkout even if stale/autofilled PII is present", () => {
    const strictResolved = resolveCheckoutBuyerValues(true, {
      buyerName: "Real Visitor Name",
      buyerEmail: "real.visitor@gmail.com",
      buyerPhone: "0321-9876543",
      shippingAddress: "Real Private House 99",
      city: "Karachi",
    });

    expect(strictResolved).toEqual(PUBLIC_DEMO_BUYER);
    expect(isApprovedPublicDemoIdentity(strictResolved)).toBe(true);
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

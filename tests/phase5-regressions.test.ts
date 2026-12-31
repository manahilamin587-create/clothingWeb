import { describe, expect, it } from "vitest";
import {
  isApprovedPublicDemoIdentity,
  PUBLIC_DEMO_BUYER,
} from "@/lib/request-guard";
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
});

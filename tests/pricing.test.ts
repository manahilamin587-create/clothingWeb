import { describe, expect, it } from "vitest";
import {
  calculateHalfUpPercentage,
  calculateOrderPricing,
  type CouponRule,
} from "@/lib/pricing";

const WELCOME10: CouponRule = {
  code: "WELCOME10",
  percentage: 10,
  startsAt: "2026-01-01T00:00:00Z",
  endsAt: null,
  enabled: true,
};

describe("Shared integer PKR pricing engine (Phase 2 & 3 rules)", () => {
  it("computes T01: 2 × Noor (3,200) without coupon -> 6,400 subtotal + 250 delivery = 6,650", () => {
    const res = calculateOrderPricing({
      lines: [{ variantId: "v1", unitPricePkr: 3200, qty: 2 }],
    });
    expect(res.subtotalPkr).toBe(6400);
    expect(res.discountPkr).toBe(0);
    expect(res.deliveryFeePkr).toBe(250);
    expect(res.totalPkr).toBe(6650);
  });

  it("computes T01 with WELCOME10: 6,400 - 640 + 250 = 6,010", () => {
    const res = calculateOrderPricing({
      lines: [{ variantId: "v1", unitPricePkr: 3200, qty: 2 }],
      requestedCouponCode: " welcome10 ",
      couponRule: WELCOME10,
    });
    expect(res.subtotalPkr).toBe(6400);
    expect(res.discountPkr).toBe(640);
    expect(res.discountedSubtotalPkr).toBe(5760);
    expect(res.deliveryFeePkr).toBe(250);
    expect(res.totalPkr).toBe(6010);
    expect(res.coupon.status).toBe("applied");
    expect(res.coupon.appliedCode).toBe("WELCOME10");
  });

  it("enforces T02 shipping boundary: 6,999 pays 250; 7,000 ships free", () => {
    const below = calculateOrderPricing({
      lines: [{ variantId: "v1", unitPricePkr: 6999, qty: 1 }],
    });
    expect(below.deliveryFeePkr).toBe(250);
    expect(below.totalPkr).toBe(7249);
    expect(below.amountToFreeShippingPkr).toBe(1);

    const exact = calculateOrderPricing({
      lines: [{ variantId: "v1", unitPricePkr: 7000, qty: 1 }],
    });
    expect(exact.deliveryFeePkr).toBe(0);
    expect(exact.totalPkr).toBe(7000);
    expect(exact.amountToFreeShippingPkr).toBe(0);
  });

  it("rounds percentage discount once to nearest rupee, half up", () => {
    expect(calculateHalfUpPercentage(105, 10)).toBe(11); // 10.5 -> 11
    expect(calculateHalfUpPercentage(104, 10)).toBe(10); // 10.4 -> 10
    expect(calculateHalfUpPercentage(2955, 10)).toBe(296); // 295.5 -> 296
  });

  it("rejects invalid and expired coupons with a clear reason and zero discount", () => {
    const invalid = calculateOrderPricing({
      lines: [{ variantId: "v1", unitPricePkr: 3200, qty: 2 }],
      requestedCouponCode: "NOPE99",
      couponRule: null,
    });
    expect(invalid.discountPkr).toBe(0);
    expect(invalid.coupon.status).toBe("invalid");
    expect(invalid.coupon.reason).toMatch(/not recognized/i);

    const expired = calculateOrderPricing({
      lines: [{ variantId: "v1", unitPricePkr: 3200, qty: 2 }],
      requestedCouponCode: "WELCOME10",
      couponRule: {
        ...WELCOME10,
        endsAt: "2026-06-01T00:00:00Z",
      },
      now: new Date("2026-12-31T12:00:00Z"),
    });
    expect(expired.discountPkr).toBe(0);
    expect(expired.coupon.status).toBe("expired");
    expect(expired.coupon.reason).toMatch(/expired/i);
  });
});

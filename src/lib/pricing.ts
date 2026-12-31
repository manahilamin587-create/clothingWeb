export const DEFAULT_DELIVERY_FEE_PKR = 250;
export const DEFAULT_FREE_SHIPPING_THRESHOLD_PKR = 7000;
export const SUPPORTED_DEMO_CITIES = ["Lahore", "Karachi", "Islamabad"] as const;

export type SupportedCity = (typeof SUPPORTED_DEMO_CITIES)[number];

export interface PricingLineInput {
  variantId: string;
  unitPricePkr: number;
  qty: number;
}

export interface CouponRule {
  code: string;
  percentage: number;
  startsAt: string | Date;
  endsAt: string | Date | null;
  enabled: boolean;
}

export interface ShippingRule {
  city: string;
  feePkr: number;
  freeThresholdPkr: number;
  estimatedDays: string;
  enabled: boolean;
}

export interface CouponEvaluation {
  appliedCode: string | null;
  percentage: number;
  discountPkr: number;
  status: "none" | "applied" | "invalid" | "expired" | "inactive";
  reason: string | null;
}

export interface OrderPricingResult {
  currency: "PKR";
  subtotalPkr: number;
  discountPkr: number;
  discountedSubtotalPkr: number;
  deliveryFeePkr: number;
  freeShippingThresholdPkr: number;
  amountToFreeShippingPkr: number;
  totalPkr: number;
  coupon: CouponEvaluation;
}

/**
 * Pure integer PKR half-up percentage calculation:
 * rounds (amount * percentage) / 100 once to nearest rupee, half up (0.5 -> 1).
 */
export function calculateHalfUpPercentage(
  amountPkr: number,
  percentage: number,
): number {
  if (!Number.isInteger(amountPkr) || amountPkr <= 0) return 0;
  if (!Number.isInteger(percentage) || percentage <= 0) return 0;
  return Math.floor((amountPkr * percentage + 50) / 100);
}

export function normalizeCouponCode(code: string | null | undefined): string {
  return (code ?? "").trim().toUpperCase();
}

export function evaluateCoupon(
  subtotalPkr: number,
  requestedCode: string | null | undefined,
  couponRule: CouponRule | null,
  now: Date = new Date(),
): CouponEvaluation {
  const normalized = normalizeCouponCode(requestedCode);
  if (!normalized) {
    return {
      appliedCode: null,
      percentage: 0,
      discountPkr: 0,
      status: "none",
      reason: null,
    };
  }

  if (!couponRule || couponRule.code.toUpperCase() !== normalized) {
    return {
      appliedCode: null,
      percentage: 0,
      discountPkr: 0,
      status: "invalid",
      reason: `Promo code "${normalized}" is not recognized.`,
    };
  }

  if (!couponRule.enabled) {
    return {
      appliedCode: null,
      percentage: 0,
      discountPkr: 0,
      status: "inactive",
      reason: `Promo code "${normalized}" is currently disabled.`,
    };
  }

  const startsAt = new Date(couponRule.startsAt);
  const endsAt = couponRule.endsAt ? new Date(couponRule.endsAt) : null;

  if (now < startsAt) {
    return {
      appliedCode: null,
      percentage: 0,
      discountPkr: 0,
      status: "inactive",
      reason: `Promo code "${normalized}" is not active yet.`,
    };
  }

  if (endsAt && now >= endsAt) {
    return {
      appliedCode: null,
      percentage: 0,
      discountPkr: 0,
      status: "expired",
      reason: `Promo code "${normalized}" has expired.`,
    };
  }

  const discountPkr = calculateHalfUpPercentage(subtotalPkr, couponRule.percentage);
  return {
    appliedCode: couponRule.code,
    percentage: couponRule.percentage,
    discountPkr,
    status: "applied",
    reason: null,
  };
}

/**
 * Single authoritative pricing function shared by POST /api/quote and POST /api/orders.
 * All values are integer PKR. Demo prices include any tax.
 */
export function calculateOrderPricing(params: {
  lines: PricingLineInput[];
  requestedCouponCode?: string | null;
  couponRule?: CouponRule | null;
  shippingRule?: Pick<ShippingRule, "feePkr" | "freeThresholdPkr"> | null;
  now?: Date;
}): OrderPricingResult {
  let subtotalPkr = 0;
  for (const line of params.lines) {
    if (!Number.isInteger(line.unitPricePkr) || line.unitPricePkr < 0) {
      throw new Error(`Invalid unit price for variant ${line.variantId}`);
    }
    if (!Number.isInteger(line.qty) || line.qty <= 0) {
      throw new Error(`Invalid quantity for variant ${line.variantId}`);
    }
    subtotalPkr += line.unitPricePkr * line.qty;
  }

  const coupon = evaluateCoupon(
    subtotalPkr,
    params.requestedCouponCode,
    params.couponRule ?? null,
    params.now,
  );

  const discountPkr = Math.min(subtotalPkr, coupon.discountPkr);
  const discountedSubtotalPkr = subtotalPkr - discountPkr;

  const feePkr = params.shippingRule?.feePkr ?? DEFAULT_DELIVERY_FEE_PKR;
  const thresholdPkr =
    params.shippingRule?.freeThresholdPkr ?? DEFAULT_FREE_SHIPPING_THRESHOLD_PKR;

  const deliveryFeePkr =
    subtotalPkr === 0
      ? 0
      : discountedSubtotalPkr < thresholdPkr
        ? feePkr
        : 0;

  const amountToFreeShippingPkr =
    subtotalPkr === 0
      ? thresholdPkr
      : Math.max(0, thresholdPkr - discountedSubtotalPkr);

  return {
    currency: "PKR",
    subtotalPkr,
    discountPkr,
    discountedSubtotalPkr,
    deliveryFeePkr,
    freeShippingThresholdPkr: thresholdPkr,
    amountToFreeShippingPkr,
    totalPkr: discountedSubtotalPkr + deliveryFeePkr,
    coupon,
  };
}

export function formatPkr(amount: number): string {
  return `PKR ${Math.round(amount).toLocaleString("en-PK")}`;
}

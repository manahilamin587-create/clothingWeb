import crypto from "node:crypto";
import {
  isSimulatorAllowed,
  signPaymentPayload,
  verifyPaymentSignature,
} from "@/lib/checkout-security";

export const DEMO_MERCHANT_ID = "loom-petal-demo";

export type PaymentEventOutcome =
  | "succeeded"
  | "declined"
  | "cancelled"
  | "timed_out";

export interface PaymentEventEnvelope {
  provider: "simulator" | "safepay_sandbox";
  merchantId: string;
  eventId: string;
  providerRef: string;
  eventType: PaymentEventOutcome;
  amountPkr: number;
  currency: string;
}

export interface PaymentAdapter {
  readonly provider: "simulator" | "safepay_sandbox";
  startSession(params: {
    providerRef: string;
    orderNumber: string;
    amountPkr: number;
  }): { redirectUrl: string; isSimulated: boolean };
  verifyEvent(rawBody: string, signature: string | null): PaymentEventEnvelope | null;
  buildSignedFixtureEvent(input: {
    providerRef: string;
    eventType: PaymentEventOutcome;
    amountPkr: number;
    currency?: string;
    eventId?: string;
    merchantId?: string;
  }): { rawBody: string; signature: string; envelope: PaymentEventEnvelope };
}

export const simulatorPaymentAdapter: PaymentAdapter = {
  provider: "simulator",

  startSession({ providerRef }) {
    if (!isSimulatorAllowed()) {
      throw new Error("Simulated payment adapter is disabled in production.");
    }
    return {
      redirectUrl: `/pay/simulator/${encodeURIComponent(providerRef)}`,
      isSimulated: true,
    };
  },

  verifyEvent(rawBody, signature) {
    if (!isSimulatorAllowed()) return null;
    if (!verifyPaymentSignature(rawBody, signature)) return null;

    try {
      const parsed = JSON.parse(rawBody) as Partial<PaymentEventEnvelope>;
      if (
        parsed.provider !== "simulator" ||
        parsed.merchantId !== DEMO_MERCHANT_ID ||
        typeof parsed.eventId !== "string" ||
        parsed.eventId.length < 6 ||
        typeof parsed.providerRef !== "string" ||
        parsed.providerRef.length < 6 ||
        typeof parsed.amountPkr !== "number" ||
        !Number.isInteger(parsed.amountPkr) ||
        parsed.amountPkr < 0 ||
        typeof parsed.currency !== "string" ||
        !["succeeded", "declined", "cancelled", "timed_out"].includes(
          String(parsed.eventType),
        )
      ) {
        return null;
      }

      return parsed as PaymentEventEnvelope;
    } catch {
      return null;
    }
  },

  buildSignedFixtureEvent(input) {
    const envelope: PaymentEventEnvelope = {
      provider: "simulator",
      merchantId: input.merchantId ?? DEMO_MERCHANT_ID,
      eventId:
        input.eventId ??
        `evt_sim_${crypto.randomBytes(12).toString("hex")}`,
      providerRef: input.providerRef,
      eventType: input.eventType,
      amountPkr: input.amountPkr,
      currency: input.currency ?? "PKR",
    };
    const rawBody = JSON.stringify(envelope);
    const signature = signPaymentPayload(rawBody);
    return { rawBody, signature, envelope };
  },
};

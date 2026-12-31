import crypto from "node:crypto";
import { cookies } from "next/headers";

export const GUEST_SESSION_COOKIE = "loom_guest_sid";

function getSigningSecret(): string {
  const configured = process.env.TRACKING_TOKEN_SECRET?.trim();
  if (configured && configured.length >= 24) {
    return configured;
  }
  if (process.env.NODE_ENV === "test") {
    return "vitest-only-deterministic-signing-secret-32b";
  }
  throw new Error(
    "Missing server-only TRACKING_TOKEN_SECRET (min 24 chars). Set it in environment settings.",
  );
}

export function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

export function generateTrackingToken(): { rawToken: string; digest: string } {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  return { rawToken, digest: sha256Hex(rawToken) };
}

export function computeCheckoutFingerprint(input: {
  items: { variantId: string; qty: number }[];
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  shippingAddress: string;
  city: string;
  couponCode: string;
  paymentMethod: string;
}): string {
  const sortedItems = [...input.items]
    .sort((a, b) => a.variantId.localeCompare(b.variantId))
    .map((i) => `${i.variantId}:${i.qty}`)
    .join(",");

  const canonical = [
    sortedItems,
    input.buyerName.trim().toLowerCase(),
    input.buyerEmail.trim().toLowerCase(),
    input.buyerPhone.trim(),
    input.shippingAddress.trim().toLowerCase(),
    input.city.trim().toLowerCase(),
    input.couponCode.trim().toUpperCase(),
    input.paymentMethod,
  ].join("|");

  return sha256Hex(canonical);
}

export async function getExistingGuestSessionId(): Promise<string | null> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(GUEST_SESSION_COOKIE)?.value;
  if (existing && /^[a-f0-9]{32,64}$/i.test(existing)) {
    return existing.toLowerCase();
  }
  return null;
}

export async function getOrCreateGuestSessionId(): Promise<{
  sessionId: string;
  isNew: boolean;
}> {
  const existing = await getExistingGuestSessionId();
  if (existing) {
    return { sessionId: existing, isNew: false };
  }
  return {
    sessionId: crypto.randomBytes(24).toString("hex"),
    isNew: true,
  };
}

export function signPaymentPayload(rawBody: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(rawBody, "utf8")
    .digest("hex");
}

export function verifyPaymentSignature(
  rawBody: string,
  signature: string | null | undefined,
): boolean {
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = signPaymentPayload(rawBody);
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signature, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isSimulatorAllowed(): boolean {
  return (
    process.env.NEXT_PUBLIC_DEMO_MODE === "true" ||
    process.env.NODE_ENV !== "production"
  );
}

export function redactEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  return `${local.slice(0, 2)}***@${domain}`;
}

import { SUPPORTED_DEMO_CITIES, type SupportedCity } from "@/lib/pricing";

const rateBuckets = new Map<string, number[]>();

export function verifySameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // Non-browser / server-to-server requests without Origin header

  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return false;

  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (rateBuckets.get(key) ?? []).filter((ts) => ts > cutoff);

  if (timestamps.length >= limit) {
    rateBuckets.set(key, timestamps);
    return { allowed: false, remaining: 0 };
  }

  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return { allowed: true, remaining: Math.max(0, limit - timestamps.length) };
}

export interface CheckoutBuyerDetails {
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  shippingAddress: string;
  city: string;
}

export const PUBLIC_DEMO_PROFILES: Record<SupportedCity, CheckoutBuyerDetails> = {
  Lahore: {
    buyerName: "Amina Demo",
    buyerEmail: "demo-buyer@loomdemo.test",
    buyerPhone: "0300-0000000",
    shippingAddress: "House 10, Sample Street, Gulberg III",
    city: "Lahore",
  },
  Karachi: {
    buyerName: "Amina Demo",
    buyerEmail: "demo-buyer@loomdemo.test",
    buyerPhone: "0300-0000000",
    shippingAddress: "Flat 4B, Demo Avenue, Clifton Block 5",
    city: "Karachi",
  },
  Islamabad: {
    buyerName: "Amina Demo",
    buyerEmail: "demo-buyer@loomdemo.test",
    buyerPhone: "0300-0000000",
    shippingAddress: "House 12, Sample Margalla Road, F-7/2",
    city: "Islamabad",
  },
};

export const PUBLIC_DEMO_BUYER = PUBLIC_DEMO_PROFILES.Lahore;

export function normalizeSupportedCity(city?: string | null): SupportedCity {
  const trimmed = (city ?? "").trim().toLowerCase();
  const matched = SUPPORTED_DEMO_CITIES.find(
    (supported) => supported.toLowerCase() === trimmed,
  );
  return matched ?? "Lahore";
}

export function getPublicDemoBuyerForCity(
  city?: string | null,
): CheckoutBuyerDetails {
  const normalized = normalizeSupportedCity(city);
  return { ...PUBLIC_DEMO_PROFILES[normalized] };
}

export function isPublicDemoStrict(): boolean {
  return process.env.NEXT_PUBLIC_PUBLIC_DEMO_STRICT === "true";
}

/**
 * Returns the canonical buyer details to display, persist, and submit at checkout.
 * In strict public demo mode, always enforces the approved fictional profile for the
 * selected supported delivery city so autofill or persisted browser storage can never
 * overwrite or store personal visitor details.
 */
export function resolveCheckoutBuyerValues(
  strictPublicDemo: boolean,
  candidate?: Partial<CheckoutBuyerDetails> | null,
): CheckoutBuyerDetails {
  if (strictPublicDemo) {
    return getPublicDemoBuyerForCity(candidate?.city);
  }
  return {
    buyerName: candidate?.buyerName ?? "",
    buyerEmail: candidate?.buyerEmail ?? "",
    buyerPhone: candidate?.buyerPhone ?? "",
    shippingAddress: candidate?.shippingAddress ?? "",
    city: candidate?.city?.trim() || PUBLIC_DEMO_BUYER.city,
  };
}

export function isApprovedPublicDemoIdentity(input: {
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  shippingAddress: string;
  city?: string;
}): boolean {
  const matchesProfile = (profile: CheckoutBuyerDetails) =>
    input.buyerName.trim().toLowerCase() === profile.buyerName.toLowerCase() &&
    input.buyerEmail.trim().toLowerCase() ===
      profile.buyerEmail.toLowerCase() &&
    input.buyerPhone.trim() === profile.buyerPhone &&
    input.shippingAddress.trim().toLowerCase() ===
      profile.shippingAddress.toLowerCase();

  if (typeof input.city === "string" && input.city.trim().length > 0) {
    const matchedCity = SUPPORTED_DEMO_CITIES.find(
      (supported) => supported.toLowerCase() === input.city!.trim().toLowerCase(),
    );
    if (!matchedCity) return false;
    return matchesProfile(PUBLIC_DEMO_PROFILES[matchedCity]);
  }

  return Object.values(PUBLIC_DEMO_PROFILES).some(matchesProfile);
}

export function isSyntheticDemoEmail(email: string): boolean {
  const lower = email.trim().toLowerCase();
  return (
    lower.endsWith("@loomdemo.test") ||
    lower.endsWith("@example.test") ||
    lower.endsWith("@example.com") ||
    lower.endsWith("@demo.local")
  );
}

const ALLOWED_IMAGE_MIME = new Set([
  "image/svg+xml",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const ALLOWED_IMAGE_EXT = /\.(svg|png|jpe?g|webp)$/i;

export function validateProductImageSpec(spec: {
  path: string;
  mimeType?: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
}): { ok: boolean; error?: string } {
  const trimmed = spec.path.trim();
  if (
    !trimmed.startsWith("/images/products/") &&
    !trimmed.startsWith("https://")
  ) {
    return {
      ok: false,
      error: "Image path must be a local /images/products/ asset or HTTPS URL.",
    };
  }
  if (!ALLOWED_IMAGE_EXT.test(trimmed.split("?")[0] ?? "")) {
    return {
      ok: false,
      error: "Only SVG, PNG, JPG, or WebP product images are allowed.",
    };
  }
  if (spec.mimeType && !ALLOWED_IMAGE_MIME.has(spec.mimeType)) {
    return { ok: false, error: `Unsupported image MIME type: ${spec.mimeType}` };
  }
  if (typeof spec.sizeBytes === "number" && spec.sizeBytes > 2 * 1024 * 1024) {
    return { ok: false, error: "Image file size must not exceed 2 MB." };
  }
  if (
    typeof spec.width === "number" &&
    typeof spec.height === "number" &&
    (spec.width < 300 ||
      spec.height < 300 ||
      spec.width > 4000 ||
      spec.height > 4000)
  ) {
    return {
      ok: false,
      error: "Image dimensions must be between 300×300 and 4000×4000 pixels.",
    };
  }
  return { ok: true };
}

/**
 * Format an ISO UTC timestamp in Pakistan Standard Time (UTC+5, Asia/Karachi).
 */
export function formatPktDateTime(iso: string | null | undefined): string {
  if (!iso) return "No end date";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Invalid date";
  return `${d.toLocaleString("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short",
  })} PKT`;
}

/**
 * Convert UTC ISO string -> `YYYY-MM-DDTHH:mm` in PKT (UTC+5) for datetime-local inputs.
 */
export function utcIsoToPktInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  const pkt = new Date(ms + 5 * 60 * 60 * 1000);
  return pkt.toISOString().slice(0, 16);
}

/**
 * Convert a `YYYY-MM-DDTHH:mm` PKT (UTC+5) datetime-local input -> canonical UTC ISO string.
 */
export function pktInputToUtcIso(pktLocal: string | null | undefined): string | null {
  const trimmed = (pktLocal ?? "").trim();
  if (!trimmed) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(trimmed)) return null;
  const isoWithOffset = `${trimmed.slice(0, 16)}:00+05:00`;
  const parsed = new Date(isoWithOffset);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { SafeProductImage } from "@/components/safe-product-image";
import { useStore } from "@/components/store-provider";
import { formatPkr, SUPPORTED_DEMO_CITIES } from "@/lib/pricing";

type CheckoutStep = "details" | "review";

interface FieldErrors {
  buyerName?: string;
  buyerEmail?: string;
  buyerPhone?: string;
  shippingAddress?: string;
  city?: string;
}

function createAttemptKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `chk_${crypto.randomUUID()}`;
  }
  return `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function CheckoutPageClient() {
  const router = useRouter();
  const {
    items,
    quote,
    quoteLoading,
    city,
    couponCode,
    isSignedIn,
    setCity,
    setCouponCode,
    refreshQuote,
    clearBag,
  } = useStore();

  const [step, setStep] = useState<CheckoutStep>("details");
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [cityInput, setCityInput] = useState(city || "Lahore");
  const [promoInput, setPromoInput] = useState(couponCode);
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "online_sim">("cod");
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const attemptKeyRef = useRef<string>(createAttemptKey());

  useEffect(() => {
    void refreshQuote();
  }, [refreshQuote]);

  const resetAttemptKey = () => {
    attemptKeyRef.current = createAttemptKey();
  };

  const validateDetails = (): FieldErrors => {
    const errs: FieldErrors = {};
    if (buyerName.trim().length < 2) {
      errs.buyerName = "Enter your full name (at least 2 characters).";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail.trim())) {
      errs.buyerEmail = "Enter a valid email address for order updates.";
    }
    if (buyerPhone.trim().length < 7) {
      errs.buyerPhone = "Enter a valid Pakistani mobile or phone number.";
    }
    if (shippingAddress.trim().length < 5) {
      errs.shippingAddress = "Enter your street address, block, or sector.";
    }
    const trimmedCity = cityInput.trim();
    const supported = SUPPORTED_DEMO_CITIES.some(
      (c) => c.toLowerCase() === trimmedCity.toLowerCase(),
    );
    if (!supported) {
      errs.city = `Demo delivery supports ${SUPPORTED_DEMO_CITIES.join(", ")} only. "${trimmedCity || "Blank"}" is not currently supported.`;
    }
    return errs;
  };

  const handleContinueToReview = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");
    const errs = validateDetails();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setFormError("Please fix the highlighted delivery details before continuing.");
      return;
    }
    setFieldErrors({});

    const matchedCity =
      SUPPORTED_DEMO_CITIES.find(
        (c) => c.toLowerCase() === cityInput.trim().toLowerCase(),
      ) ?? "Lahore";
    setCity(matchedCity);

    const fresh = await refreshQuote({
      city: matchedCity,
      couponCode: promoInput.trim(),
    });
    if (!fresh) {
      setFormError("Could not verify your bag right now. Please try again.");
      return;
    }
    if (fresh.hasBlockingConflicts) {
      setFormError(
        "One or more items in your bag changed stock or price. Please review your bag first.",
      );
      return;
    }
    resetAttemptKey();
    setStep("review");
  };

  const handleApplyPromo = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    resetAttemptKey();
    setCouponCode(promoInput.trim());
  };

  const handlePlaceOrder = async () => {
    if (!quote || items.length === 0) return;
    if (!acceptedTerms) {
      setFormError("Please confirm you understand this is a demo test order.");
      return;
    }

    setSubmitting(true);
    setFormError("");

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptKey: attemptKeyRef.current,
          items,
          buyerName: buyerName.trim(),
          buyerEmail: buyerEmail.trim(),
          buyerPhone: buyerPhone.trim(),
          shippingAddress: shippingAddress.trim(),
          city: cityInput.trim(),
          couponCode: quote.coupon.appliedCode ?? (promoInput.trim() || null),
          paymentMethod,
          expectedTotalPkr: quote.totalPkr,
        }),
      });

      const data = (await res.json()) as {
        code?: string;
        error?: string;
        fieldErrors?: FieldErrors;
        orderId?: string;
        orderNumber?: string;
        trackingToken?: string | null;
        trackingUrl?: string | null;
        paymentRedirectUrl?: string | null;
        totalPkr?: number;
        paymentMethod?: "cod" | "online_sim";
        providerRef?: string | null;
      };

      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        setFormError(
          data.error ?? "Unable to place order. Your bag has been preserved.",
        );
        if (res.status === 409) {
          // Stale quote / expired coupon / stock conflict -> refresh review & keep bag intact
          resetAttemptKey();
          await refreshQuote({
            city: cityInput.trim(),
            couponCode: promoInput.trim(),
          });
        }
        return;
      }

      // Order committed! Clear bag and route to simulated payment or persistent tracking/confirmation
      await clearBag();

      if (data.paymentRedirectUrl && data.providerRef) {
        const params = new URLSearchParams();
        if (data.trackingToken) params.set("token", data.trackingToken);
        if (data.orderNumber) params.set("order", data.orderNumber);
        if (data.totalPkr != null) params.set("amount", String(data.totalPkr));
        router.push(`${data.paymentRedirectUrl}?${params.toString()}`);
        return;
      }

      if (data.trackingUrl) {
        router.push(`${data.trackingUrl}?confirmed=1`);
      } else {
        router.push("/account/orders");
      }
    } catch {
      // Network failure: keep the SAME attemptKey so retrying is 100% idempotent!
      setFormError(
        "Connection interrupted. Tap Place Order again to safely retry without duplicating your order.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <section className="rounded-2xl border border-hairline bg-cream px-6 py-14 text-center">
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Your bag is empty
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">
          Add at least one available size to proceed to guest or customer
          checkout.
        </p>
        <Link
          href="/shop"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory hover:bg-plum-hover"
        >
          Shop collection →
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
            {isSignedIn ? "Customer Checkout" : "Guest Checkout · No Account Required"}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-plum sm:text-4xl">
            {step === "details" ? "Delivery & Payment" : "Review Your Order"}
          </h1>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <Link href="/cart" className="font-semibold text-plum underline">
            ← Edit bag
          </Link>
          {!isSignedIn ? (
            <Link
              href="/auth/sign-in?next=/checkout"
              className="font-medium text-muted hover:text-plum hover:underline"
            >
              Sign in (optional)
            </Link>
          ) : null}
        </div>
      </div>

      {formError ? (
        <div
          role="alert"
          data-testid="checkout-error"
          className="rounded-xl border border-alert/40 bg-alert/10 px-4 py-3 text-sm font-medium text-alert"
        >
          {formError}
        </div>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left 7 columns */}
        <div className="lg:col-span-7">
          {step === "details" ? (
            <form
              onSubmit={handleContinueToReview}
              noValidate
              className="space-y-6 rounded-2xl border border-hairline bg-cream p-5 sm:p-7"
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-2xl font-semibold text-ink">
                    Contact &amp; Delivery Address
                  </h2>
                  <button
                    type="button"
                    data-testid="fill-demo-buyer-btn"
                    onClick={() => {
                      setBuyerName("Amina Demo");
                      setBuyerEmail("demo-buyer@loomdemo.test");
                      setBuyerPhone("0300-0000000");
                      setShippingAddress("House 10, Sample Street, Gulberg III");
                      setCityInput("Lahore");
                      setFieldErrors({});
                      setFormError("");
                    }}
                    className="inline-flex h-9 items-center rounded-md border border-plum/40 bg-blush/60 px-3 text-xs font-semibold text-plum hover:bg-blush"
                  >
                    Use Sample Demo Details
                  </button>
                </div>

                <div>
                  <label htmlFor="chk-name" className="block text-sm font-medium text-ink">
                    Full name *
                  </label>
                  <input
                    id="chk-name"
                    name="buyerName"
                    type="text"
                    autoComplete="name"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.buyerName)}
                    aria-describedby={fieldErrors.buyerName ? "chk-name-err" : undefined}
                    className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3.5 text-sm text-ink"
                  />
                  {fieldErrors.buyerName ? (
                    <p id="chk-name-err" className="mt-1 text-xs font-medium text-alert">
                      {fieldErrors.buyerName}
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="chk-email" className="block text-sm font-medium text-ink">
                      Email address *
                    </label>
                    <input
                      id="chk-email"
                      name="buyerEmail"
                      type="email"
                      autoComplete="email"
                      value={buyerEmail}
                      onChange={(e) => setBuyerEmail(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.buyerEmail)}
                      aria-describedby={fieldErrors.buyerEmail ? "chk-email-err" : undefined}
                      className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3.5 text-sm text-ink"
                    />
                    {fieldErrors.buyerEmail ? (
                      <p id="chk-email-err" className="mt-1 text-xs font-medium text-alert">
                        {fieldErrors.buyerEmail}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label htmlFor="chk-phone" className="block text-sm font-medium text-ink">
                      Phone number *
                    </label>
                    <input
                      id="chk-phone"
                      name="buyerPhone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="0300-1234567"
                      value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.buyerPhone)}
                      aria-describedby={fieldErrors.buyerPhone ? "chk-phone-err" : undefined}
                      className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3.5 text-sm text-ink"
                    />
                    {fieldErrors.buyerPhone ? (
                      <p id="chk-phone-err" className="mt-1 text-xs font-medium text-alert">
                        {fieldErrors.buyerPhone}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div>
                  <label htmlFor="chk-address" className="block text-sm font-medium text-ink">
                    Delivery street address *
                  </label>
                  <input
                    id="chk-address"
                    name="shippingAddress"
                    type="text"
                    autoComplete="street-address"
                    placeholder="House 14, Street 6, Gulberg III"
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.shippingAddress)}
                    aria-describedby={
                      fieldErrors.shippingAddress ? "chk-address-err" : undefined
                    }
                    className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3.5 text-sm text-ink"
                  />
                  {fieldErrors.shippingAddress ? (
                    <p id="chk-address-err" className="mt-1 text-xs font-medium text-alert">
                      {fieldErrors.shippingAddress}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="chk-city" className="block text-sm font-medium text-ink">
                    City * (Supported demo cities: Lahore, Karachi, Islamabad)
                  </label>
                  <input
                    id="chk-city"
                    name="city"
                    list="supported-demo-cities"
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.city)}
                    aria-describedby={fieldErrors.city ? "chk-city-err" : undefined}
                    className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3.5 text-sm text-ink"
                  />
                  <datalist id="supported-demo-cities">
                    {SUPPORTED_DEMO_CITIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                  {fieldErrors.city ? (
                    <p id="chk-city-err" className="mt-1 text-xs font-medium text-alert">
                      {fieldErrors.city}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Payment method */}
              <fieldset className="space-y-3 border-t border-hairline pt-5">
                <legend className="font-serif text-2xl font-semibold text-ink">
                  Payment Method
                </legend>
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${
                    paymentMethod === "cod"
                      ? "border-plum bg-blush/70"
                      : "border-hairline bg-white"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    checked={paymentMethod === "cod"}
                    onChange={() => setPaymentMethod("cod")}
                    className="mt-1 h-4 w-4 accent-plum"
                  />
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      Cash on Delivery (COD)
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      Pay in cash when your parcel arrives. No online card
                      required.
                    </p>
                  </div>
                </label>

                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${
                    paymentMethod === "online_sim"
                      ? "border-plum bg-blush/70"
                      : "border-hairline bg-white"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="online_sim"
                    checked={paymentMethod === "online_sim"}
                    onChange={() => setPaymentMethod("online_sim")}
                    className="mt-1 h-4 w-4 accent-plum"
                  />
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      Simulated Online Payment{" "}
                      <span className="ml-1 rounded bg-plum px-1.5 py-0.5 font-mono text-[10px] uppercase text-ivory">
                        Test Mode
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      Exercises server-verified success, decline, cancel, and
                      timeout flows with a 15-minute stock hold. Never collects
                      real card details.
                    </p>
                  </div>
                </label>
              </fieldset>

              <button
                type="submit"
                disabled={quoteLoading}
                data-testid="continue-review-btn"
                className="inline-flex h-12 w-full items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory hover:bg-plum-hover disabled:opacity-60"
              >
                Continue to Order Review →
              </button>
            </form>
          ) : (
            <div
              data-testid="checkout-review-panel"
              className="space-y-6 rounded-2xl border border-hairline bg-cream p-5 sm:p-7"
            >
              {/* Address summary + Edit link */}
              <div className="flex items-start justify-between gap-4 border-b border-hairline pb-4">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    Delivery Address
                  </h2>
                  <p className="mt-1 text-sm font-medium text-ink">{buyerName}</p>
                  <p className="text-sm text-muted">
                    {shippingAddress}, {cityInput}
                  </p>
                  <p className="text-xs text-muted">
                    {buyerPhone} · {buyerEmail}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep("details")}
                  className="text-xs font-semibold text-plum underline"
                >
                  Edit
                </button>
              </div>

              {/* Payment summary + Edit link */}
              <div className="flex items-start justify-between gap-4 border-b border-hairline pb-4">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    Payment Method
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {paymentMethod === "cod"
                      ? `Cash on Delivery — ${formatPkr(quote?.totalPkr ?? 0)} due on delivery`
                      : "Simulated Online Payment (Test Mode — no real charge)"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep("details")}
                  className="text-xs font-semibold text-plum underline"
                >
                  Edit
                </button>
              </div>

              {/* Line items + Edit bag link */}
              <div className="space-y-3 border-b border-hairline pb-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    Items
                  </h2>
                  <Link
                    href="/cart"
                    className="text-xs font-semibold text-plum underline"
                  >
                    Edit bag
                  </Link>
                </div>
                <ul className="space-y-2.5">
                  {(quote?.lines ?? []).map((line) => (
                    <li
                      key={line.variantId}
                      className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-ivory p-3 text-sm"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-14 w-11 shrink-0 overflow-hidden rounded bg-cream">
                          <SafeProductImage
                            src={line.imagePath}
                            alt={line.imageAlt}
                            width={44}
                            height={56}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">
                            {line.productName}
                          </p>
                          <p className="text-xs text-muted">
                            {line.color} · Size {line.size} · Qty{" "}
                            {line.requestedQty} ·{" "}
                            <span className="font-mono">{line.sku}</span>
                          </p>
                        </div>
                      </div>
                      <p className="shrink-0 font-semibold text-plum">
                        {formatPkr(line.lineTotalPkr)}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Terms notice */}
              <label className="flex items-start gap-2.5 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-plum"
                />
                <span>
                  I understand this is a fictional Loom &amp; Petal demo store
                  accepting test orders only (no real parcels or charges), and I
                  agree to the{" "}
                  <Link href="/shipping" className="text-plum underline">
                    delivery
                  </Link>{" "}
                  and{" "}
                  <Link href="/returns" className="text-plum underline">
                    7-day demo return
                  </Link>{" "}
                  terms.
                </span>
              </label>

              <button
                type="button"
                disabled={submitting || quoteLoading || Boolean(quote?.hasBlockingConflicts)}
                onClick={() => void handlePlaceOrder()}
                data-testid="place-order-btn"
                className="inline-flex h-12 w-full items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory hover:bg-plum-hover disabled:opacity-50"
              >
                {submitting
                  ? "Placing order..."
                  : paymentMethod === "cod"
                    ? `Place COD Order · ${formatPkr(quote?.totalPkr ?? 0)}`
                    : `Continue to Simulated Payment · ${formatPkr(quote?.totalPkr ?? 0)}`}
              </button>
            </div>
          )}
        </div>

        {/* Right 5 columns: Authoritative Server Quote Summary */}
        <aside className="lg:col-span-5">
          <div className="lg:sticky lg:top-24 space-y-4 rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Server Quote Summary
            </h2>

            <form onSubmit={handleApplyPromo} className="space-y-1.5">
              <label
                htmlFor="chk-promo"
                className="block text-xs font-semibold uppercase tracking-wider text-muted"
              >
                Promo Code
              </label>
              <div className="flex gap-2">
                <input
                  id="chk-promo"
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="WELCOME10"
                  maxLength={32}
                  className="h-11 min-w-0 flex-1 rounded-md border border-hairline bg-white px-3 font-mono text-sm uppercase text-ink"
                />
                <button
                  type="submit"
                  className="h-11 shrink-0 rounded-md border border-plum bg-ivory px-4 text-sm font-semibold text-plum hover:bg-blush"
                >
                  Apply
                </button>
              </div>
              {quote?.coupon.status === "applied" ? (
                <p className="text-xs text-available">
                  Code <strong>{quote.coupon.appliedCode}</strong> applied (
                  {quote.coupon.percentage}% off)
                </p>
              ) : quote?.coupon.reason ? (
                <p role="alert" className="text-xs font-medium text-alert">
                  {quote.coupon.reason}
                </p>
              ) : null}
            </form>

            {quote ? (
              <dl className="space-y-2 border-t border-hairline pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">Subtotal</dt>
                  <dd data-testid="chk-subtotal" className="font-medium text-ink">
                    {formatPkr(quote.subtotalPkr)}
                  </dd>
                </div>
                {quote.discountPkr > 0 ? (
                  <div className="flex justify-between text-available">
                    <dt>Discount ({quote.coupon.appliedCode})</dt>
                    <dd data-testid="chk-discount" className="font-medium">
                      − {formatPkr(quote.discountPkr)}
                    </dd>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <dt className="text-muted">Delivery ({quote.shipping.city})</dt>
                  <dd data-testid="chk-delivery" className="font-medium text-ink">
                    {quote.deliveryFeePkr === 0
                      ? "Free"
                      : formatPkr(quote.deliveryFeePkr)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-hairline pt-3 text-base font-bold text-ink">
                  <dt>
                    {paymentMethod === "cod" ? "Due on Delivery" : "Total Due"}
                  </dt>
                  <dd data-testid="chk-total" className="text-plum">
                    {formatPkr(quote.totalPkr)}
                  </dd>
                </div>
              </dl>
            ) : null}

            <p className="text-xs text-muted">
              Demo prices include any tax. Flat PKR 250 delivery below PKR
              7,000; free at PKR 7,000 or more.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

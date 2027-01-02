"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { SafeProductImage } from "@/components/safe-product-image";
import { useStore } from "@/components/store-provider";
import { formatPkr, SUPPORTED_DEMO_CITIES } from "@/lib/pricing";
import {
  getPublicDemoBuyerForCity,
  isPublicDemoStrict,
  normalizeSupportedCity,
  PUBLIC_DEMO_BUYER,
  resolveCheckoutBuyerValues,
} from "@/lib/request-guard";

type CheckoutStep = "details" | "review";

interface FieldErrors {
  buyerName?: string;
  buyerEmail?: string;
  buyerPhone?: string;
  shippingAddress?: string;
  city?: string;
}

const ATTEMPT_STORAGE_KEY = "loom_checkout_attempt_v1";

interface PersistedAttempt {
  attemptKey: string;
  uncertain: boolean;
  step: CheckoutStep;
  reviewSignature?: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  shippingAddress: string;
  cityInput: string;
  promoInput: string;
  paymentMethod: "cod" | "online_sim";
}

function scrollToCheckoutElement(el: HTMLElement | null, focus = true) {
  if (!el || typeof window === "undefined") return;
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const headerEl = document.querySelector("header");
  const headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 104;
  const targetTop =
    el.getBoundingClientRect().top + window.scrollY - headerHeight - 16;

  window.scrollTo({
    top: Math.max(0, targetTop),
    behavior: prefersReducedMotion ? "auto" : "smooth",
  });

  if (focus) {
    el.focus({ preventScroll: true });
  }
}

function createAttemptKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `chk_${crypto.randomUUID()}`;
  }
  return `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function readPersistedAttempt(): PersistedAttempt | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(ATTEMPT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedAttempt>;
    if (!parsed.attemptKey || parsed.attemptKey.length < 6) return null;
    return {
      attemptKey: parsed.attemptKey,
      uncertain: Boolean(parsed.uncertain),
      step: parsed.step === "review" ? "review" : "details",
      reviewSignature:
        typeof parsed.reviewSignature === "string"
          ? parsed.reviewSignature
          : undefined,
      buyerName: parsed.buyerName ?? "",
      buyerEmail: parsed.buyerEmail ?? "",
      buyerPhone: parsed.buyerPhone ?? "",
      shippingAddress: parsed.shippingAddress ?? "",
      cityInput: parsed.cityInput ?? "Lahore",
      promoInput: parsed.promoInput ?? "",
      paymentMethod: parsed.paymentMethod === "online_sim" ? "online_sim" : "cod",
    };
  } catch {
    return null;
  }
}

function writePersistedAttempt(state: PersistedAttempt | null) {
  if (typeof window === "undefined") return;
  try {
    if (!state) {
      window.sessionStorage.removeItem(ATTEMPT_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(ATTEMPT_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore restricted storage environments
  }
}

interface CheckoutPageClientProps {
  strictPublicDemo?: boolean;
}

export function CheckoutPageClient({
  strictPublicDemo = isPublicDemoStrict(),
}: CheckoutPageClientProps = {}) {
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

  const initialBuyer = resolveCheckoutBuyerValues(strictPublicDemo, {
    city: city || PUBLIC_DEMO_BUYER.city,
  });

  const [step, setStep] = useState<CheckoutStep>("details");
  const [buyerName, setBuyerName] = useState(initialBuyer.buyerName);
  const [buyerEmail, setBuyerEmail] = useState(initialBuyer.buyerEmail);
  const [buyerPhone, setBuyerPhone] = useState(initialBuyer.buyerPhone);
  const [shippingAddress, setShippingAddress] = useState(
    initialBuyer.shippingAddress,
  );
  const [cityInput, setCityInput] = useState(initialBuyer.city);
  const [prevStoreCity, setPrevStoreCity] = useState(city);
  const [promoInput, setPromoInput] = useState(couponCode);
  const [prevStoreCoupon, setPrevStoreCoupon] = useState(couponCode);
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "online_sim">("cod");
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [reviewNotice, setReviewNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sessionReady, setSessionReady] = useState<boolean>(true);
  const [sessionWarning, setSessionWarning] = useState<string>("");
  const [uncertainAttempt, setUncertainAttempt] = useState<boolean>(false);

  const attemptKeyRef = useRef<string>(createAttemptKey());
  const inFlightRef = useRef<boolean>(false);
  const reviewedSignatureRef = useRef<string | null>(null);
  const pendingStepScrollRef = useRef<boolean>(false);
  const checkoutHeadingRef = useRef<HTMLHeadingElement>(null);
  const errorBannerRef = useRef<HTMLDivElement>(null);

  if (city !== prevStoreCity) {
    setPrevStoreCity(city);
    setCityInput(city);
  }
  if (couponCode !== prevStoreCoupon) {
    setPrevStoreCoupon(couponCode);
    setPromoInput(couponCode);
  }

  const activeBuyer = resolveCheckoutBuyerValues(strictPublicDemo, {
    buyerName,
    buyerEmail,
    buyerPhone,
    shippingAddress,
    city: strictPublicDemo ? city : cityInput,
  });

  const itemsSig = items
    .map((item) => `${item.variantId}:${item.qty}`)
    .sort()
    .join(",");
  const citySig = (strictPublicDemo ? city : cityInput).trim().toLowerCase();
  const couponSig = couponCode.trim().toUpperCase();
  const checkoutSignature = `${citySig}|${couponSig}|${itemsSig}`;

  // Keep quote fresh for the currently selected city & coupon
  useEffect(() => {
    void refreshQuote({ city });
  }, [city, refreshQuote]);

  // Scroll & move keyboard focus to checkout heading when transitioning between steps
  useEffect(() => {
    if (!pendingStepScrollRef.current) return;
    pendingStepScrollRef.current = false;
    const rafId = requestAnimationFrame(() => {
      scrollToCheckoutElement(checkoutHeadingRef.current, true);
    });
    return () => cancelAnimationFrame(rafId);
  }, [step]);

  // Invalidate outdated checkout review whenever city, coupon, or bag contents change
  useEffect(() => {
    if (
      step === "review" &&
      !uncertainAttempt &&
      reviewedSignatureRef.current !== null &&
      reviewedSignatureRef.current !== checkoutSignature
    ) {
      reviewedSignatureRef.current = null;
      attemptKeyRef.current = createAttemptKey();
      writePersistedAttempt(null);
      pendingStepScrollRef.current = true;
      queueMicrotask(() => {
        setStep("details");
        setReviewNotice(
          "Delivery city, promo code, or bag items changed. Please confirm your updated order summary before continuing.",
        );
      });
    }
  }, [step, uncertainAttempt, checkoutSignature]);

  // Hydrate any persisted in-flight/reviewed attempt across refresh or reconnect.
  // Preserves the single-source-of-truth StoreProvider city (never overwrites Karachi with stale Lahore).
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const saved = readPersistedAttempt();
      if (!saved) return;
      attemptKeyRef.current = saved.attemptKey;

      const currentCity = normalizeSupportedCity(
        typeof window !== "undefined"
          ? window.localStorage.getItem("loom_delivery_city_v1") || city
          : city,
      );

      const hydratedBuyer = resolveCheckoutBuyerValues(strictPublicDemo, {
        buyerName: saved.buyerName,
        buyerEmail: saved.buyerEmail,
        buyerPhone: saved.buyerPhone,
        shippingAddress: saved.shippingAddress,
        city: strictPublicDemo ? currentCity : saved.cityInput || currentCity,
      });
      setBuyerName(hydratedBuyer.buyerName);
      setBuyerEmail(hydratedBuyer.buyerEmail);
      setBuyerPhone(hydratedBuyer.buyerPhone);
      setShippingAddress(hydratedBuyer.shippingAddress);
      setCityInput(hydratedBuyer.city);
      if (saved.promoInput) setPromoInput(saved.promoInput);
      setPaymentMethod(saved.paymentMethod);
      setUncertainAttempt(saved.uncertain);

      const savedCityMatches =
        !saved.cityInput ||
        saved.cityInput.trim().toLowerCase() === currentCity.toLowerCase();
      if (
        saved.step === "review" &&
        (saved.uncertain || savedCityMatches)
      ) {
        reviewedSignatureRef.current = saved.reviewSignature ?? null;
        setStep("review");
      }
    });
    return () => {
      active = false;
    };
  }, [strictPublicDemo, city]);

  // Establish and confirm stable HttpOnly guest session BEFORE order submission
  useEffect(() => {
    let active = true;
    async function ensureSession() {
      try {
        const first = await fetch("/api/checkout/session", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });
        const firstData = (await first.json()) as {
          mode?: string;
          confirmed?: boolean;
        };
        if (!active) return;
        if (firstData.confirmed) {
          setSessionReady(true);
          setSessionWarning("");
          return;
        }
        // Second check confirms browser actually retained the HttpOnly cookie
        const second = await fetch("/api/checkout/session", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });
        const secondData = (await second.json()) as { confirmed?: boolean };
        if (!active) return;
        if (secondData.confirmed) {
          setSessionReady(true);
          setSessionWarning("");
        } else {
          setSessionReady(false);
          setSessionWarning(
            "Your browser is blocking checkout cookies. Enable cookies and reload this page to place an order safely — your bag is preserved.",
          );
        }
      } catch {
        if (!active) return;
        setSessionReady(false);
        setSessionWarning(
          "Could not verify your checkout session. Check your connection and reload to retry safely.",
        );
      }
    }
    void ensureSession();
    return () => {
      active = false;
    };
  }, [isSignedIn]);

  const persistAttemptState = (overrides: Partial<PersistedAttempt> = {}) => {
    const safeBuyer = resolveCheckoutBuyerValues(strictPublicDemo, {
      buyerName: overrides.buyerName ?? buyerName,
      buyerEmail: overrides.buyerEmail ?? buyerEmail,
      buyerPhone: overrides.buyerPhone ?? buyerPhone,
      shippingAddress: overrides.shippingAddress ?? shippingAddress,
      city: overrides.cityInput ?? (strictPublicDemo ? city : cityInput),
    });
    writePersistedAttempt({
      attemptKey: attemptKeyRef.current,
      uncertain: overrides.uncertain ?? uncertainAttempt,
      step: overrides.step ?? step,
      reviewSignature: overrides.reviewSignature ?? reviewedSignatureRef.current ?? undefined,
      buyerName: safeBuyer.buyerName,
      buyerEmail: safeBuyer.buyerEmail,
      buyerPhone: safeBuyer.buyerPhone,
      shippingAddress: safeBuyer.shippingAddress,
      cityInput: safeBuyer.city,
      promoInput: overrides.promoInput ?? promoInput,
      paymentMethod: overrides.paymentMethod ?? paymentMethod,
    });
  };

  const resetAttemptKey = () => {
    if (uncertainAttempt) return; // Never discard an unresolved submission silently
    attemptKeyRef.current = createAttemptKey();
    writePersistedAttempt(null);
  };

  const validateDetails = (): FieldErrors => {
    if (strictPublicDemo) {
      return {};
    }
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

  const handleReturnToDetails = () => {
    reviewedSignatureRef.current = null;
    pendingStepScrollRef.current = true;
    setStep("details");
  };

  const handleStrictCityChange = (nextCity: string) => {
    const normalized = normalizeSupportedCity(nextCity);
    resetAttemptKey();
    setReviewNotice("");
    setCityInput(normalized);
    setCity(normalized);
  };

  const handleContinueToReview = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");
    setReviewNotice("");
    const errs = validateDetails();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setFormError("Please fix the highlighted delivery details before continuing.");
      const fieldOrder: Array<[keyof FieldErrors, string]> = [
        ["buyerName", "chk-name"],
        ["buyerEmail", "chk-email"],
        ["buyerPhone", "chk-phone"],
        ["shippingAddress", "chk-address"],
        ["city", "chk-city"],
      ];
      const firstInvalidId = fieldOrder.find(([key]) => Boolean(errs[key]))?.[1];
      requestAnimationFrame(() => {
        const targetEl = firstInvalidId
          ? document.getElementById(firstInvalidId)
          : errorBannerRef.current;
        scrollToCheckoutElement(targetEl ?? errorBannerRef.current, true);
      });
      return;
    }
    setFieldErrors({});

    const safeBuyer = resolveCheckoutBuyerValues(strictPublicDemo, {
      buyerName,
      buyerEmail,
      buyerPhone,
      shippingAddress,
      city: strictPublicDemo ? city : cityInput,
    });

    const matchedCity = normalizeSupportedCity(safeBuyer.city);
    setCity(matchedCity);

    const fresh = await refreshQuote({
      city: matchedCity,
      couponCode: promoInput.trim(),
    });
    if (!fresh) {
      setFormError("Could not verify your bag right now. Please try again.");
      requestAnimationFrame(() =>
        scrollToCheckoutElement(errorBannerRef.current, true),
      );
      return;
    }
    if (fresh.hasBlockingConflicts) {
      setFormError(
        "One or more items in your bag changed stock or price. Please review your bag first.",
      );
      requestAnimationFrame(() =>
        scrollToCheckoutElement(errorBannerRef.current, true),
      );
      return;
    }
    if (!uncertainAttempt) {
      attemptKeyRef.current = createAttemptKey();
    }
    const itemsSig = items
      .map((item) => `${item.variantId}:${item.qty}`)
      .sort()
      .join(",");
    const nextSignature = `${matchedCity.toLowerCase()}|${(fresh.coupon.appliedCode ?? promoInput.trim()).toUpperCase()}|${itemsSig}`;
    reviewedSignatureRef.current = nextSignature;
    persistAttemptState({
      step: "review",
      cityInput: matchedCity,
      reviewSignature: nextSignature,
    });
    pendingStepScrollRef.current = true;
    setStep("review");
  };

  const handleApplyPromo = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    resetAttemptKey();
    setCouponCode(promoInput.trim());
  };

  const handlePlaceOrder = async () => {
    if (!quote || items.length === 0 || inFlightRef.current) return;
    if (!sessionReady) {
      setFormError(
        sessionWarning ||
          "Checkout session is not confirmed yet. Enable cookies and try again.",
      );
      requestAnimationFrame(() =>
        scrollToCheckoutElement(errorBannerRef.current, true),
      );
      return;
    }
    if (!acceptedTerms) {
      setFormError("Please confirm you understand this is a demo test order.");
      requestAnimationFrame(() =>
        scrollToCheckoutElement(errorBannerRef.current, true),
      );
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setFormError("");
    setUncertainAttempt(true);
    persistAttemptState({ step: "review", uncertain: true });

    const submitBuyer = resolveCheckoutBuyerValues(strictPublicDemo, {
      buyerName,
      buyerEmail,
      buyerPhone,
      shippingAddress,
      city: strictPublicDemo ? city : cityInput,
    });

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptKey: attemptKeyRef.current,
          items,
          buyerName: submitBuyer.buyerName.trim(),
          buyerEmail: submitBuyer.buyerEmail.trim(),
          buyerPhone: submitBuyer.buyerPhone.trim(),
          shippingAddress: submitBuyer.shippingAddress.trim(),
          city: submitBuyer.city.trim(),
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
        requestAnimationFrame(() =>
          scrollToCheckoutElement(errorBannerRef.current, true),
        );
        // Definitive pre-commit rejection: safe to resolve uncertainty & allow edits
        if (
          res.status === 422 ||
          res.status === 409 ||
          res.status === 503 ||
          res.status === 428
        ) {
          setUncertainAttempt(false);
          if (res.status === 409) {
            attemptKeyRef.current = createAttemptKey();
            writePersistedAttempt(null);
            await refreshQuote({
              city: cityInput.trim(),
              couponCode: promoInput.trim(),
            });
          } else {
            persistAttemptState({ uncertain: false });
          }
        }
        return;
      }

      // Order confirmed! Clear persisted attempt and bag ONLY after confirmed success
      setUncertainAttempt(false);
      writePersistedAttempt(null);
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
      } else if (isSignedIn) {
        router.push("/account/orders");
      } else {
        setFormError(
          `Order ${data.orderNumber ?? ""} was confirmed, but no tracking link was returned. Please retry to recover your tracking page.`,
        );
      }
    } catch {
      // Network failure / dropped response: keep SAME attemptKey & uncertain flag so retry recovers!
      setUncertainAttempt(true);
      persistAttemptState({ step: "review", uncertain: true });
      setFormError(
        "Connection interrupted before confirmation arrived. Tap Place Order again to check and safely recover your order without creating a duplicate.",
      );
    } finally {
      inFlightRef.current = false;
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
          <h1
            ref={checkoutHeadingRef}
            tabIndex={-1}
            data-testid="checkout-step-heading"
            className="mt-1 scroll-mt-32 font-serif text-3xl font-semibold text-plum focus:outline-none sm:text-4xl"
          >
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

      {/* Two-step editorial checkout progress */}
      <ol
        aria-label="Checkout progress"
        className="flex items-center gap-3 text-xs font-medium"
      >
        <li
          className={`flex items-center gap-2 ${
            step === "details" ? "text-plum" : "text-available"
          }`}
        >
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-semibold ${
              step === "details"
                ? "bg-plum text-ivory"
                : "bg-available/15 text-available"
            }`}
          >
            {step === "review" ? "✓" : "1"}
          </span>
          <span>Delivery &amp; Payment</span>
        </li>
        <li aria-hidden="true" className="h-px w-8 bg-hairline" />
        <li
          className={`flex items-center gap-2 ${
            step === "review" ? "text-plum" : "text-muted"
          }`}
        >
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-semibold ${
              step === "review"
                ? "bg-plum text-ivory"
                : "border border-hairline bg-cream text-muted"
            }`}
          >
            2
          </span>
          <span>Review &amp; Confirm</span>
        </li>
      </ol>

      {sessionWarning ? (
        <div
          role="alert"
          data-testid="checkout-session-warning"
          className="rounded-xl border border-alert/40 bg-alert/10 px-4 py-3 text-sm font-medium text-alert"
        >
          {sessionWarning}
        </div>
      ) : null}

      {uncertainAttempt && !submitting ? (
        <div
          role="status"
          data-testid="checkout-recovery-banner"
          className="rounded-xl border border-plum/40 bg-blush/80 px-4 py-3 text-sm text-ink"
        >
          <strong>Previous submission status is uncertain.</strong> Tap{" "}
          <strong>Check &amp; Complete Order</strong> below before making edits so
          we can recover your confirmation without placing a duplicate order.
        </div>
      ) : null}

      {reviewNotice ? (
        <div
          role="status"
          data-testid="checkout-review-invalidated"
          className="rounded-xl border border-plum/30 bg-blush/60 px-4 py-3 text-sm text-ink"
        >
          {reviewNotice}
        </div>
      ) : null}

      {formError ? (
        <div
          ref={errorBannerRef}
          tabIndex={-1}
          role="alert"
          data-testid="checkout-error"
          className="scroll-mt-32 rounded-xl border border-alert/40 bg-alert/10 px-4 py-3 text-sm font-medium text-alert focus:outline-none"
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
                  {!strictPublicDemo ? (
                    <button
                      type="button"
                      data-testid="fill-demo-buyer-btn"
                      onClick={() => {
                        const demoProfile = getPublicDemoBuyerForCity(city);
                        setBuyerName(demoProfile.buyerName);
                        setBuyerEmail(demoProfile.buyerEmail);
                        setBuyerPhone(demoProfile.buyerPhone);
                        setShippingAddress(demoProfile.shippingAddress);
                        setCityInput(demoProfile.city);
                        if (demoProfile.city !== city) {
                          setCity(demoProfile.city);
                        }
                        setFieldErrors({});
                        setFormError("");
                      }}
                      className="inline-flex h-9 items-center rounded-md border border-plum/40 bg-blush/60 px-3 text-xs font-semibold text-plum hover:bg-blush"
                    >
                      Use Sample Demo Details
                    </button>
                  ) : null}
                </div>

                {strictPublicDemo ? (
                  <div
                    role="note"
                    data-testid="strict-demo-checkout-notice"
                    className="rounded-lg border border-plum/30 bg-blush/55 px-4 py-3 text-xs leading-relaxed text-ink sm:text-sm"
                  >
                    You are exploring a demo store. Sample customer details have
                    been provided so you can experience checkout safely. No real
                    payment or delivery will occur.
                  </div>
                ) : null}

                <div>
                  <label htmlFor="chk-name" className="block text-sm font-medium text-ink">
                    Full name *
                  </label>
                  <input
                    id="chk-name"
                    name="buyerName"
                    type="text"
                    autoComplete={strictPublicDemo ? "off" : "name"}
                    readOnly={strictPublicDemo}
                    aria-readonly={strictPublicDemo ? "true" : undefined}
                    value={activeBuyer.buyerName}
                    onChange={(e) => {
                      if (!strictPublicDemo) setBuyerName(e.target.value);
                    }}
                    aria-invalid={Boolean(fieldErrors.buyerName)}
                    aria-describedby={fieldErrors.buyerName ? "chk-name-err" : undefined}
                    className={`mt-1.5 h-11 w-full rounded-md border border-hairline px-3.5 text-sm ${
                      strictPublicDemo
                        ? "cursor-default bg-ivory/80 text-muted"
                        : "bg-white text-ink"
                    }`}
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
                      autoComplete={strictPublicDemo ? "off" : "email"}
                      readOnly={strictPublicDemo}
                      aria-readonly={strictPublicDemo ? "true" : undefined}
                      value={activeBuyer.buyerEmail}
                      onChange={(e) => {
                        if (!strictPublicDemo) setBuyerEmail(e.target.value);
                      }}
                      aria-invalid={Boolean(fieldErrors.buyerEmail)}
                      aria-describedby={fieldErrors.buyerEmail ? "chk-email-err" : undefined}
                      className={`mt-1.5 h-11 w-full rounded-md border border-hairline px-3.5 text-sm ${
                        strictPublicDemo
                          ? "cursor-default bg-ivory/80 text-muted"
                          : "bg-white text-ink"
                      }`}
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
                      autoComplete={strictPublicDemo ? "off" : "tel"}
                      readOnly={strictPublicDemo}
                      aria-readonly={strictPublicDemo ? "true" : undefined}
                      placeholder="0300-1234567"
                      value={activeBuyer.buyerPhone}
                      onChange={(e) => {
                        if (!strictPublicDemo) setBuyerPhone(e.target.value);
                      }}
                      aria-invalid={Boolean(fieldErrors.buyerPhone)}
                      aria-describedby={fieldErrors.buyerPhone ? "chk-phone-err" : undefined}
                      className={`mt-1.5 h-11 w-full rounded-md border border-hairline px-3.5 text-sm ${
                        strictPublicDemo
                          ? "cursor-default bg-ivory/80 text-muted"
                          : "bg-white text-ink"
                      }`}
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
                    autoComplete={strictPublicDemo ? "off" : "street-address"}
                    readOnly={strictPublicDemo}
                    aria-readonly={strictPublicDemo ? "true" : undefined}
                    placeholder="House 14, Street 6, Gulberg III"
                    value={activeBuyer.shippingAddress}
                    onChange={(e) => {
                      if (!strictPublicDemo) setShippingAddress(e.target.value);
                    }}
                    aria-invalid={Boolean(fieldErrors.shippingAddress)}
                    aria-describedby={
                      fieldErrors.shippingAddress ? "chk-address-err" : undefined
                    }
                    className={`mt-1.5 h-11 w-full rounded-md border border-hairline px-3.5 text-sm ${
                      strictPublicDemo
                        ? "cursor-default bg-ivory/80 text-muted"
                        : "bg-white text-ink"
                    }`}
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
                  {strictPublicDemo ? (
                    <select
                      id="chk-city"
                      name="city"
                      value={activeBuyer.city}
                      onChange={(e) => handleStrictCityChange(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3.5 text-sm text-ink"
                    >
                      {SUPPORTED_DEMO_CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <>
                      <input
                        id="chk-city"
                        name="city"
                        autoComplete="off"
                        list="supported-demo-cities"
                        value={activeBuyer.city}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setCityInput(nextVal);
                          const matched = SUPPORTED_DEMO_CITIES.find(
                            (c) => c.toLowerCase() === nextVal.trim().toLowerCase(),
                          );
                          if (matched) {
                            setCity(matched);
                          }
                        }}
                        aria-invalid={Boolean(fieldErrors.city)}
                        aria-describedby={fieldErrors.city ? "chk-city-err" : undefined}
                        className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3.5 text-sm text-ink"
                      />
                      <datalist id="supported-demo-cities">
                        {SUPPORTED_DEMO_CITIES.map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </>
                  )}
                  {quote?.shipping.estimatedDays &&
                  quote.shipping.city.toLowerCase() ===
                    activeBuyer.city.trim().toLowerCase() ? (
                    <p
                      data-testid="chk-city-eta"
                      className="mt-1 text-xs text-muted"
                    >
                      Est. delivery to {quote.shipping.city}:{" "}
                      {quote.shipping.estimatedDays}
                    </p>
                  ) : null}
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
                      Try a test payment · No money will be taken
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      Preview approved, declined, cancelled, and timed-out test
                      payments with a 15-minute stock hold. Never collects real
                      card details.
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
                  <p className="mt-1 text-sm font-medium text-ink">
                    {activeBuyer.buyerName}
                  </p>
                  <p className="text-sm text-muted">
                    {activeBuyer.shippingAddress}, {activeBuyer.city}
                  </p>
                  <p className="text-xs text-muted">
                    {activeBuyer.buyerPhone} · {activeBuyer.buyerEmail}
                  </p>
                </div>
                {!strictPublicDemo ? (
                  <button
                    type="button"
                    onClick={handleReturnToDetails}
                    className="text-xs font-semibold text-plum underline"
                  >
                    Edit
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleReturnToDetails}
                    className="text-xs font-semibold text-plum underline"
                  >
                    Change city
                  </button>
                )}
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
                      : "Try a test payment · No money will be taken"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleReturnToDetails}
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
                disabled={
                  submitting ||
                  quoteLoading ||
                  Boolean(quote?.hasBlockingConflicts) ||
                  (quote != null &&
                    quote.shipping.city.toLowerCase() !==
                      activeBuyer.city.trim().toLowerCase())
                }
                onClick={() => void handlePlaceOrder()}
                data-testid="place-order-btn"
                className="inline-flex h-12 w-full items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory hover:bg-plum-hover disabled:opacity-50"
              >
                {submitting
                  ? "Placing order..."
                  : quoteLoading
                    ? "Updating quote..."
                    : uncertainAttempt
                      ? `Check & Complete Order · ${formatPkr(quote?.totalPkr ?? 0)}`
                      : paymentMethod === "cod"
                        ? `Place COD Order · ${formatPkr(quote?.totalPkr ?? 0)}`
                        : `Try Test Payment · ${formatPkr(quote?.totalPkr ?? 0)}`}
              </button>
            </div>
          )}
        </div>

        {/* Right 5 columns: Authoritative Server Quote Summary */}
        <aside className="lg:col-span-5">
          <div className="lg:sticky lg:top-24 space-y-4 rounded-2xl border border-hairline bg-cream p-5 sm:p-6">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Order summary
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
              All prices in PKR (demo store · test orders only).{" "}
              {quote
                ? quote.freeShippingThresholdPkr > 0
                  ? quote.deliveryFeePkr === 0
                    ? `Free delivery applies on orders of ${formatPkr(quote.freeShippingThresholdPkr)} or more.`
                    : `Delivery fee is ${formatPkr(quote.deliveryFeePkr)} below ${formatPkr(quote.freeShippingThresholdPkr)}; free at ${formatPkr(quote.freeShippingThresholdPkr)}+.`
                  : "Free delivery applies."
                : "Delivery calculated at checkout."}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

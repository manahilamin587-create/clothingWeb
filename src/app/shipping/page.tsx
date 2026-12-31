import type { Metadata } from "next";
import Link from "next/link";
import { formatPkr } from "@/lib/pricing";
import { fetchPublicStoreRules } from "@/lib/store-rules";

export const metadata: Metadata = {
  title: "Shipping & Delivery",
  description:
    "Domestic PKR delivery fees, supported cities, and delivery timelines.",
};

export default async function ShippingPage() {
  const rules = await fetchPublicStoreRules();

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
        Delivery Policy (Demo)
      </p>
      <h1 className="mt-1 font-serif text-3xl font-semibold text-plum sm:text-4xl">
        Shipping &amp; Delivery
      </h1>

      <div className="mt-6 space-y-6 rounded-2xl border border-hairline bg-cream p-6 text-sm leading-relaxed text-muted sm:p-8">
        <section>
          <h2 className="font-serif text-xl font-semibold text-ink">
            Supported Cities &amp; Timelines
          </h2>
          {rules.shippingRules.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              {rules.shippingRules.map((rule) => (
                <li key={rule.city}>
                  <strong className="text-ink">{rule.city}:</strong>{" "}
                  {rule.estimatedDays} ·{" "}
                  {rule.feePkr === 0
                    ? "Free delivery"
                    : `${formatPkr(rule.feePkr)} (free at ${formatPkr(rule.freeThresholdPkr)}+)`}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2">
              Delivery availability and charges are calculated at checkout.
            </p>
          )}
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-ink">
            Delivery Charges (PKR)
          </h2>
          <p className="mt-2">
            {rules.uniformFeePkr !== null &&
            rules.uniformFreeThresholdPkr !== null ? (
              <>
                Orders with a discounted merchandise value below{" "}
                <strong className="text-ink">
                  {formatPkr(rules.uniformFreeThresholdPkr)}
                </strong>{" "}
                carry a flat delivery fee of{" "}
                <strong className="text-ink">
                  {formatPkr(rules.uniformFeePkr)}
                </strong>
                . Orders of{" "}
                <strong className="text-ink">
                  {formatPkr(rules.uniformFreeThresholdPkr)} or more
                </strong>{" "}
                ship free across all supported cities.
              </>
            ) : (
              "Delivery fees vary by city and are calculated at checkout after any active promo discount."
            )}
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-ink">
            Cash on Delivery &amp; Demo Notice
          </h2>
          <p className="mt-2">
            Cash on Delivery is available without signing in. Because Loom &amp;
            Petal is an independent demo store, test orders only are recorded
            and no real parcels or charges occur.
          </p>
        </section>
      </div>

      <div className="mt-6 flex gap-4 text-sm">
        <Link
          href="/returns"
          className="font-semibold text-plum hover:underline"
        >
          Read Return Policy →
        </Link>
        <Link href="/shop" className="font-semibold text-ink hover:underline">
          Back to Shop
        </Link>
      </div>
    </div>
  );
}

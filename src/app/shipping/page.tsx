import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Shipping & Delivery",
  description: "Domestic PKR shipping fees, supported demo cities, and delivery timelines.",
};

export default function ShippingPage() {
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
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <strong className="text-ink">Lahore:</strong> 1–2 business days
            </li>
            <li>
              <strong className="text-ink">Islamabad:</strong> 2–3 business days
            </li>
            <li>
              <strong className="text-ink">Karachi:</strong> 3–4 business days
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-ink">
            Delivery Charges (PKR)
          </h2>
          <p className="mt-2">
            Orders with a discounted merchandise value below{" "}
            <strong className="text-ink">PKR 7,000</strong> carry a flat
            delivery fee of <strong className="text-ink">PKR 250</strong>.
            Orders of <strong className="text-ink">PKR 7,000 or more</strong>{" "}
            ship free across all supported cities.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-ink">
            Cash on Delivery &amp; Demo Notice
          </h2>
          <p className="mt-2">
            Cash on Delivery (COD) is available without signing in. Because Loom
            &amp; Petal is an independent portfolio demo store, no real parcels
            are dispatched and no real funds are collected.
          </p>
        </section>
      </div>

      <div className="mt-6 flex gap-4 text-sm">
        <Link href="/returns" className="font-semibold text-plum hover:underline">
          Read Return Policy →
        </Link>
        <Link href="/shop" className="font-semibold text-ink hover:underline">
          Back to Shop
        </Link>
      </div>
    </div>
  );
}

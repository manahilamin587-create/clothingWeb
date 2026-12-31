import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Help Center",
  description: "Frequently asked questions for Loom & Petal.",
};

const FAQS = [
  {
    q: "Do I need an account to place an order?",
    a: "No. Guest checkout is supported by default for Cash on Delivery across Lahore, Karachi, and Islamabad. Creating an account is optional and lets you sync favorites, your bag, and order history across devices.",
  },
  {
    q: "How are delivery charges calculated?",
    a: "Domestic delivery is flat PKR 250 when your discounted merchandise subtotal is below PKR 7,000, and free at PKR 7,000 or more.",
  },
  {
    q: "How do promo codes work?",
    a: "Demo code WELCOME10 applies 10% off merchandise subtotal, rounded once to the nearest rupee (half up). One active code may be used per order.",
  },
  {
    q: "Why does a size show as unavailable?",
    a: "Inventory is tracked individually by SKU (style + color + size). If a size has 0 stock, it is disabled until restocked.",
  },
];

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
        Customer Support
      </p>
      <h1 className="mt-1 font-serif text-3xl font-semibold text-plum sm:text-4xl">
        Help Center
      </h1>
      <p className="mt-2 text-sm text-muted sm:text-base">
        Quick answers about sizing, delivery, returns, and demo store rules.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Link
          href="/shipping"
          className="rounded-xl border border-hairline bg-cream p-4 hover:border-plum"
        >
          <h2 className="font-serif text-lg font-semibold text-plum">Shipping</h2>
          <p className="mt-1 text-xs text-muted">Cities, fees &amp; delivery estimates</p>
        </Link>
        <Link
          href="/returns"
          className="rounded-xl border border-hairline bg-cream p-4 hover:border-plum"
        >
          <h2 className="font-serif text-lg font-semibold text-plum">Returns</h2>
          <p className="mt-1 text-xs text-muted">7-day demo return window &amp; rules</p>
        </Link>
        <Link
          href="/contact"
          className="rounded-xl border border-hairline bg-cream p-4 hover:border-plum"
        >
          <h2 className="font-serif text-lg font-semibold text-plum">Contact</h2>
          <p className="mt-1 text-xs text-muted">Send a message to the studio</p>
        </Link>
      </div>

      <dl className="mt-8 space-y-4">
        {FAQS.map((item) => (
          <div
            key={item.q}
            className="rounded-xl border border-hairline bg-cream p-5"
          >
            <dt className="font-serif text-lg font-semibold text-ink">
              {item.q}
            </dt>
            <dd className="mt-2 text-sm leading-relaxed text-muted">{item.a}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Returns & Exchanges",
  description: "7-day demo return window and inspection rules for Loom & Petal.",
};

export default function ReturnsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
        Return Policy (Demo)
      </p>
      <h1 className="mt-1 font-serif text-3xl font-semibold text-plum sm:text-4xl">
        Returns &amp; Cancellations
      </h1>

      <div className="mt-6 space-y-6 rounded-2xl border border-hairline bg-cream p-6 text-sm leading-relaxed text-muted sm:p-8">
        <section>
          <h2 className="font-serif text-xl font-semibold text-ink">
            7-Day Demo Return Window
          </h2>
          <p className="mt-2">
            Delivered items may be requested for return within{" "}
            <strong className="text-ink">7 days of delivery</strong> provided
            garments are unworn, unwashed, and include their original woven tag.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-ink">
            Inspection &amp; Restocking
          </h2>
          <p className="mt-2">
            Staff inspect returned units upon receipt. Approved resellable items
            are returned to SKU stock once; damaged items remain off sale.
            Refunds are tracked separately in test mode after reconciliation.
          </p>
        </section>

        <section>
          <h2 className="font-serif text-xl font-semibold text-ink">
            Cancellations Before Dispatch
          </h2>
          <p className="mt-2">
            Orders in <code className="font-mono text-ink">placed</code> or{" "}
            <code className="font-mono text-ink">packed</code> state may be
            cancelled before dispatch, restoring variant stock once. Once
            shipped, orders follow the return process above.
          </p>
        </section>
      </div>

      <div className="mt-6 flex gap-4 text-sm">
        <Link href="/contact" className="font-semibold text-plum hover:underline">
          Need help? Contact us →
        </Link>
        <Link href="/shop" className="font-semibold text-ink hover:underline">
          Back to Shop
        </Link>
      </div>
    </div>
  );
}

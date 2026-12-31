import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Guest and customer checkout for Loom & Petal.",
};

export default function CheckoutPlaceholderPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 text-center sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-plum">
        Phase 3 Upcoming
      </p>
      <h1 className="mt-2 font-serif text-3xl font-semibold text-ink sm:text-4xl">
        Guest Checkout Ready for Phase 3
      </h1>
      <p className="mx-auto mt-3 max-w-md text-sm text-muted">
        Your shopping bag passed live server stock &amp; quote verification.
        Transactional COD and simulated online checkout will be wired up in
        Phase 3 (Tasks 3.1–3.12).
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link
          href="/cart"
          className="inline-flex h-11 items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory hover:bg-plum-hover"
        >
          ← Return to bag
        </Link>
        <Link
          href="/shop"
          className="inline-flex h-11 items-center justify-center rounded-md border border-plum px-6 text-sm font-semibold text-plum hover:bg-blush"
        >
          Continue shopping
        </Link>
      </div>
    </div>
  );
}

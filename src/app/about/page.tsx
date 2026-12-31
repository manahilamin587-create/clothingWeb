import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About",
  description: "About Loom & Petal — a fictional ready-to-wear boutique concept for Lahore.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
        Our Story
      </p>
      <h1 className="mt-1 font-serif text-3xl font-semibold text-plum sm:text-4xl">
        About Loom &amp; Petal
      </h1>

      <div className="mt-6 space-y-4 rounded-2xl border border-hairline bg-cream p-6 text-sm leading-relaxed text-muted sm:p-8 sm:text-base">
        <p>
          <strong className="text-ink">Loom &amp; Petal</strong> is an
          independent concept ready-to-wear label designed for Lahore&apos;s
          long warm seasons. Every silhouette — from band-collar cotton kurtas
          to relaxed linen two-piece sets — focuses on breathable natural
          weaves, straightforward sizing, and honest per-size availability.
        </p>
        <p>
          Built as a full-stack custom e-commerce reference application using
          Next.js App Router, TypeScript, Tailwind CSS, and Supabase PostgreSQL
          with Row-Level Security, this storefront demonstrates real SKU-level
          inventory control, server-authoritative PKR pricing, guest checkout,
          and protected owner operations.
        </p>
        <p className="rounded-lg bg-blush px-4 py-3 text-xs text-ink">
          All styles, prices, and transactions on this site are fictional demo
          data. No real orders are shipped and no real money is collected.
        </p>
      </div>

      <div className="mt-6">
        <Link
          href="/shop"
          className="inline-flex h-11 items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory hover:bg-plum-hover"
        >
          Explore the collection →
        </Link>
      </div>
    </div>
  );
}

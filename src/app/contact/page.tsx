import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/contact-form";
import { isPublicDemoStrict } from "@/lib/request-guard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact the Loom & Petal demo studio in Lahore.",
};

export default function ContactPage() {
  const strictDemo = isPublicDemoStrict();

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-plum">
        Customer Care
      </p>
      <h1 className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        Contact Us
      </h1>

      {strictDemo ? (
        <section
          aria-labelledby="demo-contact-heading"
          data-testid="public-demo-contact-notice"
          className="mt-6 border border-hairline bg-cream p-6 sm:p-8"
        >
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-plum">
            Portfolio Demonstration · Privacy Notice
          </p>
          <h2
            id="demo-contact-heading"
            className="mt-2 font-serif text-2xl font-semibold text-ink sm:text-3xl"
          >
            Contact submissions are disabled in this public demo
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
            Loom &amp; Petal is an interactive full-stack e-commerce portfolio
            demonstration. To protect visitor privacy and ensure no personal
            names, email addresses, or messages are collected on the public
            preview, direct contact form submissions are turned off.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            You can continue exploring the full ready-to-wear catalog, garment
            size guides, shipping and return policies, or experience the guest
            shopping bag and demo checkout using built-in sample details.
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/shop"
              className="inline-flex h-11 items-center justify-center rounded-sm bg-plum px-6 text-xs font-semibold uppercase tracking-[0.14em] text-ivory transition-colors hover:bg-plum-hover"
            >
              Browse Collection
            </Link>
            <Link
              href="/help"
              className="inline-flex h-11 items-center justify-center rounded-sm border border-plum/50 bg-ivory px-6 text-xs font-semibold uppercase tracking-[0.14em] text-plum transition-colors hover:bg-blush/60"
            >
              Visit Help Center
            </Link>
            <Link
              href="/"
              className="inline-flex h-11 items-center justify-center rounded-sm border border-hairline bg-transparent px-6 text-xs font-semibold uppercase tracking-[0.14em] text-ink transition-colors hover:border-plum hover:text-plum"
            >
              Return Home
            </Link>
          </div>
        </section>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted sm:text-base">
            Questions about sizing, fabric care, or a demo order? Submit the
            form below — messages are captured locally in the demo database with
            no real outbound email sent.
          </p>

          <div className="mt-6 rounded-2xl border border-hairline bg-cream p-6 sm:p-8">
            <ContactForm />
          </div>
        </>
      )}
    </div>
  );
}

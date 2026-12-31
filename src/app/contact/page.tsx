import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact the Loom & Petal demo studio in Lahore.",
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
        Customer Care
      </p>
      <h1 className="mt-1 font-serif text-3xl font-semibold text-plum sm:text-4xl">
        Contact Us
      </h1>
      <p className="mt-2 text-sm text-muted sm:text-base">
        Questions about sizing, fabric care, or a demo order? Submit the form
        below — messages are captured locally in the demo database with no real
        outbound email sent.
      </p>

      <div className="mt-6 rounded-2xl border border-hairline bg-cream p-6 sm:p-8">
        <ContactForm />
      </div>
    </div>
  );
}

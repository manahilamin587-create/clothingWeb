import type { Metadata } from "next";
import { CheckoutPageClient } from "@/components/checkout-page-client";
import { isPublicDemoStrict } from "@/lib/request-guard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout",
  description:
    "Guest and customer checkout for Loom & Petal (PKR, COD & test payment simulator).",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  const strictPublicDemo = isPublicDemoStrict();
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <CheckoutPageClient strictPublicDemo={strictPublicDemo} />
    </div>
  );
}

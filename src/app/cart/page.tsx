import type { Metadata } from "next";
import { CartPageClient } from "@/components/cart-page-client";

export const metadata: Metadata = {
  title: "Shopping Bag",
  description:
    "Review your selected sizes, apply a promo code, and view a live server-calculated PKR quote.",
};

export default function CartPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <CartPageClient />
    </div>
  );
}

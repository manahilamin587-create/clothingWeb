import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-hairline bg-cream text-ink">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3 lg:px-8">
        <div>
          <p className="font-serif text-xl font-bold tracking-[0.06em] text-plum">
            Loom &amp; Petal
          </p>
          <p className="mt-2 max-w-xs text-sm text-muted">
            Fictional Lahore ready-to-wear label crafted for breathable everyday
            dressing in cotton, lawn, cambric, and linen.
          </p>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-plum">
            Storefront
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/" className="text-ink hover:text-plum hover:underline">
                Home
              </Link>
            </li>
            <li>
              <Link
                href="/shop"
                className="text-ink hover:text-plum hover:underline"
              >
                Shop Collection
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-plum">
            Delivery &amp; Demo Terms
          </h2>
          <p className="mt-3 text-sm text-muted">
            Cash on Delivery across Lahore, Karachi, and Islamabad. PKR 250 flat
            shipping, free on orders PKR 7,000 and above.
          </p>
          <p className="mt-2 font-mono text-xs text-muted">
            Portfolio concept · Test orders only · No real charges
          </p>
        </div>
      </div>

      <div className="border-t border-hairline px-4 py-4 text-center text-xs text-muted sm:px-6 lg:px-8">
        © 2026 Loom &amp; Petal Demo Store. Built with Next.js, TypeScript &amp;
        Tailwind CSS.
      </div>
    </footer>
  );
}

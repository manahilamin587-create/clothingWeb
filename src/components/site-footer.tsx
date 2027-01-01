import Link from "next/link";
import { fetchPublicStoreRules } from "@/lib/store-rules";

export async function SiteFooter() {
  const rules = await fetchPublicStoreRules();

  return (
    <footer className="border-t border-hairline bg-cream text-ink">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-12 lg:px-8">
        <div className="md:col-span-4">
          <Link
            href="/"
            className="font-serif text-2xl font-semibold uppercase tracking-[0.14em] text-plum"
          >
            Loom &amp; Petal
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
            Contemporary Lahore ready-to-wear boutique concept crafted in
            breathable cotton, lawn, cambric, and linen. All prices in PKR.
          </p>
          <p className="mt-4 inline-block border border-hairline bg-ivory px-2.5 py-1 font-mono text-[11px] text-muted">
            Demo store · Test orders only
          </p>
        </div>

        <div className="md:col-span-2">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-plum">
            Shop
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link
                href="/shop"
                className="text-ink/85 transition-colors hover:text-plum"
              >
                Shop All
              </Link>
            </li>
            <li>
              <Link
                href="/shop?sort=newest"
                className="text-ink/85 transition-colors hover:text-plum"
              >
                New Arrivals
              </Link>
            </li>
            <li>
              <Link
                href="/collections/kurtas"
                className="text-ink/85 transition-colors hover:text-plum"
              >
                Kurtas
              </Link>
            </li>
            <li>
              <Link
                href="/collections/sets"
                className="text-ink/85 transition-colors hover:text-plum"
              >
                Two-Piece Sets
              </Link>
            </li>
            <li>
              <Link
                href="/collections/shirts"
                className="text-ink/85 transition-colors hover:text-plum"
              >
                Shirts
              </Link>
            </li>
            <li>
              <Link
                href="/collections/trousers"
                className="text-ink/85 transition-colors hover:text-plum"
              >
                Trousers
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-plum">
            Customer Care
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link
                href="/help"
                className="text-ink/85 transition-colors hover:text-plum"
              >
                Help Center &amp; Size Guide
              </Link>
            </li>
            <li>
              <Link
                href="/shipping"
                className="text-ink/85 transition-colors hover:text-plum"
              >
                Shipping Policy
              </Link>
            </li>
            <li>
              <Link
                href="/returns"
                className="text-ink/85 transition-colors hover:text-plum"
              >
                Returns &amp; Exchanges
              </Link>
            </li>
            <li>
              <Link
                href="/about"
                className="text-ink/85 transition-colors hover:text-plum"
              >
                Our Story &amp; Demo Terms
              </Link>
            </li>
            <li>
              <Link
                href="/contact"
                className="text-ink/85 transition-colors hover:text-plum"
              >
                Contact Us
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-plum">
            Delivery &amp; Portfolio Notice
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            Cash on Delivery across{" "}
            {rules.supportedCities.length > 0
              ? rules.supportedCities.join(", ")
              : "supported cities"}
            . {rules.deliverySummary}.
          </p>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Online payment options are simulated for demonstration only. No real
            payment credentials are collected or charged.
          </p>
        </div>
      </div>

      <div className="border-t border-hairline/80 px-4 py-5 text-center text-xs text-muted sm:px-6 lg:px-8">
        © 2026 Loom &amp; Petal. Independent full-stack e-commerce portfolio
        concept.
      </div>
    </footer>
  );
}

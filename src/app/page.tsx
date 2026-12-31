import Link from "next/link";

const COLLECTIONS_PREVIEW = [
  {
    name: "Kurtas",
    note: "Band collars, front pleats, and breathable everyday cuts.",
    href: "/shop?category=Kurtas",
  },
  {
    name: "Two-Piece Sets",
    note: "Matched tunics and relaxed trousers in lawn, cotton, and linen.",
    href: "/shop?category=Sets",
  },
  {
    name: "Shirts",
    note: "Boxy camp collars, wrap ties, and striped cambric silhouettes.",
    href: "/shop?category=Shirts",
  },
  {
    name: "Trousers",
    note: "Straight, wide, tapered, and pull-on lounge fits.",
    href: "/shop?category=Trousers",
  },
] as const;

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
      {/* Primary Editorial Collection Story */}
      <section
        aria-labelledby="collection-story-heading"
        className="overflow-hidden rounded-2xl bg-plum text-ivory shadow-sm"
      >
        <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:p-14">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-blush">
              Lahore Ready-to-Wear · Collection 01
            </p>
            <h1
              id="collection-story-heading"
              className="mt-3 font-serif text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl"
            >
              The Summer Loom
              <span className="block italic text-blush">
                Cut for quiet warmth.
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-ivory/90 sm:text-lg">
              Small-batch kurtas, two-piece sets, shirts, and tailored trousers
              woven in breathable cotton, lawn, cambric, and linen. Sized clearly
              from S to L with live per-size stock and simple cash on delivery.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/shop"
                className="inline-flex min-h-12 items-center justify-center rounded-md bg-ivory px-7 py-3 text-base font-semibold text-plum transition-colors hover:bg-blush"
              >
                Shop now
                <span aria-hidden="true" className="ml-2">
                  →
                </span>
              </Link>
              <span className="text-sm text-blush">
                PKR 250 delivery · Free on orders PKR 7,000+
              </span>
            </div>
          </div>

          {/* Editorial woven hang-tag motif (lightweight SVG, zero layout shift) */}
          <div className="lg:col-span-5">
            <div className="mx-auto max-w-xs rounded-xl border border-blush/25 bg-plum-hover/60 p-6 text-center">
              <svg
                viewBox="0 0 240 260"
                className="mx-auto h-52 w-48 sm:h-60 sm:w-56"
                role="img"
                aria-label="Loom & Petal woven garment tag illustration"
              >
                <path
                  d="M120 14 C120 4, 148 4, 142 36"
                  fill="none"
                  stroke="#EBD7CE"
                  strokeWidth="2"
                />
                <polygon
                  points="76,34 164,34 196,70 196,238 44,238 44,70"
                  fill="#EBD7CE"
                />
                <circle cx="120" cy="56" r="6" fill="#4A1D33" />
                <g
                  transform="translate(120, 126)"
                  fill="none"
                  stroke="#4A1D33"
                  strokeWidth="1.5"
                >
                  <ellipse rx="14" ry="34" transform="rotate(0)" />
                  <ellipse rx="14" ry="34" transform="rotate(36)" />
                  <ellipse rx="14" ry="34" transform="rotate(72)" />
                  <ellipse rx="14" ry="34" transform="rotate(108)" />
                  <ellipse rx="14" ry="34" transform="rotate(144)" />
                </g>
                <text
                  x="120"
                  y="188"
                  textAnchor="middle"
                  fill="#4A1D33"
                  fontSize="11"
                  fontFamily="monospace"
                  fontWeight="600"
                >
                  LP01-IND-M
                </text>
                <g fill="#4A1D33" opacity="0.85">
                  <rect x="74" y="200" width="3" height="22" />
                  <rect x="80" y="200" width="2" height="22" />
                  <rect x="86" y="200" width="5" height="22" />
                  <rect x="94" y="200" width="2" height="22" />
                  <rect x="100" y="200" width="4" height="22" />
                  <rect x="108" y="200" width="2" height="22" />
                  <rect x="114" y="200" width="5" height="22" />
                  <rect x="123" y="200" width="2" height="22" />
                  <rect x="129" y="200" width="4" height="22" />
                  <rect x="137" y="200" width="2" height="22" />
                  <rect x="143" y="200" width="5" height="22" />
                  <rect x="152" y="200" width="2" height="22" />
                  <rect x="158" y="200" width="4" height="22" />
                  <rect x="165" y="200" width="2" height="22" />
                </g>
              </svg>
              <p className="mt-3 font-serif text-lg font-medium text-ivory">
                Every size tracked individually
              </p>
              <p className="mt-1 text-xs text-blush">
                23 published styles across 4 silhouettes
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Four Categories Preview */}
      <section aria-labelledby="categories-heading" className="mt-10 sm:mt-14">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
              Silhouettes
            </p>
            <h2
              id="categories-heading"
              className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl"
            >
              Browse by category
            </h2>
          </div>
          <Link
            href="/shop"
            className="text-sm font-semibold text-plum hover:underline"
          >
            View all →
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {COLLECTIONS_PREVIEW.map((cat) => (
            <Link
              key={cat.name}
              href={cat.href}
              className="group flex flex-col justify-between rounded-xl border border-hairline bg-cream p-4 transition-colors hover:border-plum hover:bg-blush/60 sm:p-5"
            >
              <div>
                <h3 className="font-serif text-xl font-semibold text-plum">
                  {cat.name}
                </h3>
                <p className="mt-2 text-sm text-muted">{cat.note}</p>
              </div>
              <span className="mt-4 inline-flex items-center text-xs font-semibold uppercase tracking-[0.12em] text-ink group-hover:text-plum">
                Explore <span aria-hidden="true" className="ml-1">→</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Store Promises */}
      <section
        aria-label="Delivery and returns summary"
        className="mt-10 rounded-xl border border-hairline bg-cream p-5 sm:mt-14 sm:p-7"
      >
        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <h2 className="font-serif text-lg font-semibold text-plum">
              Guest Cash on Delivery
            </h2>
            <p className="mt-1 text-sm text-muted">
              Check out without creating an account across Lahore, Karachi, and
              Islamabad.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-lg font-semibold text-plum">
              Transparent PKR Pricing
            </h2>
            <p className="mt-1 text-sm text-muted">
              Flat PKR 250 delivery under PKR 7,000, and free delivery at PKR
              7,000 or more.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-lg font-semibold text-plum">
              7-Day Demo Returns
            </h2>
            <p className="mt-1 text-sm text-muted">
              Clear garment measurements in centimetres and a straightforward
              return flow.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

import Link from "next/link";
import type { CatalogProduct } from "@/lib/catalog";
import { formatPkr } from "@/lib/pricing";
import { FavoriteButton } from "@/components/favorite-button";
import { SafeProductImage } from "@/components/safe-product-image";

export const COLOR_DOT_HEX: Record<string, string> = {
  Indigo: "#263B59",
  Sand: "#D6C4AB",
  Rose: "#C68F96",
  Sage: "#7E937B",
  Oat: "#E5DACB",
  Ink: "#232127",
  Olive: "#596342",
  Rust: "#9A4730",
};

interface ProductCardProps {
  product: CatalogProduct;
  priority?: boolean;
  wishlistSlot?: React.ReactNode;
}

export function ProductCard({
  product,
  priority = false,
  wishlistSlot,
}: ProductCardProps) {
  const isSoldOut = product.totalStock === 0;
  const priceLabel =
    product.minPricePkr === product.maxPricePkr
      ? formatPkr(product.minPricePkr)
      : `From ${formatPkr(product.minPricePkr)}`;

  return (
    <article
      data-testid="product-card"
      className="group relative flex flex-col overflow-hidden rounded-xl border border-hairline bg-cream transition-colors hover:border-plum/60"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-blush/40">
        <Link
          href={`/products/${product.slug}`}
          className="block h-full w-full"
        >
          <SafeProductImage
            src={product.coverImage.path}
            alt={product.coverImage.alt}
            priority={priority}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </Link>

        {isSoldOut ? (
          <span className="pointer-events-none absolute top-2.5 left-2.5 rounded bg-alert px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-ivory">
            Sold out
          </span>
        ) : product.isFeatured ? (
          <span className="pointer-events-none absolute top-2.5 left-2.5 rounded bg-plum px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-ivory">
            Featured
          </span>
        ) : null}

        <div className="absolute top-2 right-2 z-10">
          {wishlistSlot ?? (
            <FavoriteButton
              productId={product.id}
              productName={product.name}
            />
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
          {product.category.name} · {product.fabric}
        </p>
        <h2 className="mt-1 font-serif text-lg font-semibold leading-snug text-ink">
          <Link
            href={`/products/${product.slug}`}
            className="hover:text-plum hover:underline"
          >
            {product.name}
          </Link>
        </h2>
        <p className="mt-1.5 text-sm font-bold text-plum">{priceLabel}</p>

        <div className="mt-auto pt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {product.colors.map((color) => (
              <span
                key={color}
                className="inline-flex items-center gap-1 text-xs text-muted"
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-3 w-3 rounded-full border border-ink/25"
                  style={{ backgroundColor: COLOR_DOT_HEX[color] ?? "#4A1D33" }}
                />
                <span>{color}</span>
              </span>
            ))}
          </div>
          <span
            className={`font-mono text-[11px] font-medium ${
              isSoldOut ? "text-alert" : "text-available"
            }`}
          >
            {isSoldOut ? "Sold out" : "In stock"}
          </span>
        </div>
      </div>
    </article>
  );
}

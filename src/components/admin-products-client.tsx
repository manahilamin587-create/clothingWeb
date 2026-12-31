"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatPkr } from "@/lib/pricing";

export interface AdminCategoryOption {
  id: string;
  slug: string;
  name: string;
}

export interface AdminProductVariant {
  id: string;
  sku: string;
  color: string;
  size: string;
  price_pkr: number;
  stock: number;
}

export interface AdminProductImage {
  id: string;
  color: string;
  path: string;
  alt: string;
  position: number;
}

export interface AdminProductItem {
  id: string;
  slug: string;
  name: string;
  category_id: string;
  category_name: string;
  fabric: string;
  description: string;
  status: "draft" | "published" | "archived";
  is_featured: boolean;
  variants: AdminProductVariant[];
  images: AdminProductImage[];
}

export function AdminProductsClient({
  categories,
  products,
}: {
  categories: AdminCategoryOption[];
  products: AdminProductItem[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    message: string;
  } | null>(null);

  // Create form state
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [fabric, setFabric] = useState("100% Cotton");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"draft" | "published">("draft");
  const [isFeatured, setIsFeatured] = useState(false);
  const [variantSku, setVariantSku] = useState("LP99-IVR-M");
  const [variantColor, setVariantColor] = useState("Ivory");
  const [variantSize, setVariantSize] = useState<"S" | "M" | "L">("M");
  const [variantPrice, setVariantPrice] = useState("3600");
  const [variantStock, setVariantStock] = useState("4");
  const [imagePath, setImagePath] = useState("/images/products/fallback.svg");
  const [imageAlt, setImageAlt] = useState("");

  // Per-product inline edit price & image order state
  const [priceEdits, setPriceEdits] = useState<Record<string, string>>({});
  const [imagePosEdits, setImagePosEdits] = useState<Record<string, string>>({});

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("create");
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: slug.trim().toLowerCase(),
          name: name.trim(),
          categoryId,
          fabric: fabric.trim(),
          description: description.trim(),
          status,
          isFeatured,
          variants: [
            {
              sku: variantSku.trim().toUpperCase(),
              color: variantColor.trim(),
              size: variantSize,
              pricePkr: Number.parseInt(variantPrice, 10) || 0,
              stock: Number.parseInt(variantStock, 10) || 0,
            },
          ],
          images: [
            {
              color: variantColor.trim(),
              path: imagePath.trim() || "/images/products/fallback.svg",
              alt:
                imageAlt.trim() || `${name.trim()} in ${variantColor.trim()}`,
              position: 0,
              width: 800,
              height: 1000,
            },
          ],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Failed to create style.",
        });
      } else {
        setFeedback({
          type: "ok",
          message: `Created style "${data.product?.name}" (${data.product?.status}).`,
        });
        setShowCreate(false);
        setName("");
        setSlug("");
        setDescription("");
        router.refresh();
      }
    } catch {
      setFeedback({ type: "error", message: "Network error creating style." });
    } finally {
      setBusyId(null);
    }
  }

  async function patchProduct(
    productId: string,
    body: Record<string, unknown>,
    okMsg: string,
  ) {
    setBusyId(productId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Could not update style.",
        });
      } else {
        setFeedback({ type: "ok", message: okMsg });
        router.refresh();
      }
    } catch {
      setFeedback({ type: "error", message: "Network error updating style." });
    } finally {
      setBusyId(null);
    }
  }

  async function saveVariantAndImageEdits(product: AdminProductItem) {
    const variantPriceUpdates = product.variants
      .filter((v) => priceEdits[v.id] !== undefined)
      .map((v) => ({
        variantId: v.id,
        pricePkr: Number.parseInt(priceEdits[v.id], 10),
      }))
      .filter((u) => Number.isInteger(u.pricePkr) && u.pricePkr > 0);

    const imageUpdates = product.images
      .filter((img) => imagePosEdits[img.id] !== undefined)
      .map((img) => ({
        imageId: img.id,
        position: Math.max(0, Number.parseInt(imagePosEdits[img.id], 10) || 0),
      }));

    if (variantPriceUpdates.length === 0 && imageUpdates.length === 0) {
      setFeedback({ type: "ok", message: "No pending price or image changes." });
      return;
    }

    await patchProduct(
      product.id,
      { variantPriceUpdates, imageUpdates },
      `Saved variant prices & image ordering for ${product.name}.`,
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex h-11 items-center justify-center rounded-md bg-plum px-5 text-sm font-semibold text-ivory hover:bg-plum-hover"
        >
          {showCreate ? "Close New Style Form" : "+ Add New Style"}
        </button>
        <p className="text-xs text-muted">
          Archived styles are hidden from shoppers while preserving historical
          order snapshots.
        </p>
      </div>

      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "error"
              ? "border-alert/40 bg-alert/10 text-alert"
              : "border-available/40 bg-available/10 text-available"
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      {showCreate ? (
        <form
          onSubmit={handleCreateProduct}
          className="space-y-4 rounded-2xl border border-plum/30 bg-cream p-5 sm:p-6"
        >
          <h2 className="font-serif text-xl font-semibold text-plum">
            Create New Style
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-name"
                className="block text-xs font-medium uppercase text-muted"
              >
                Style Name
              </label>
              <input
                id="new-name"
                required
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!slug) {
                    setSlug(
                      val
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-|-$/g, ""),
                    );
                  }
                }}
                placeholder="e.g., Farah Linen Kurta"
                className="mt-1 h-10 w-full rounded-md border border-hairline bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="new-slug"
                className="block text-xs font-medium uppercase text-muted"
              >
                URL Slug
              </label>
              <input
                id="new-slug"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="farah-linen-kurta"
                className="mt-1 h-10 w-full rounded-md border border-hairline bg-white px-3 font-mono text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="new-category"
                className="block text-xs font-medium uppercase text-muted"
              >
                Category
              </label>
              <select
                id="new-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-hairline bg-white px-3 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="new-fabric"
                className="block text-xs font-medium uppercase text-muted"
              >
                Fabric
              </label>
              <input
                id="new-fabric"
                required
                value={fabric}
                onChange={(e) => setFabric(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-hairline bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="new-status"
                className="block text-xs font-medium uppercase text-muted"
              >
                Initial Status
              </label>
              <select
                id="new-status"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as "draft" | "published")
                }
                className="mt-1 h-10 w-full rounded-md border border-hairline bg-white px-3 text-sm"
              >
                <option value="draft">Draft (hidden)</option>
                <option value="published">Published (live)</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="new-desc"
              className="block text-xs font-medium uppercase text-muted"
            >
              Description
            </label>
            <textarea
              id="new-desc"
              required
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Breathable everyday silhouette tailored in Lahore."
              className="mt-1 w-full rounded-md border border-hairline bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="rounded-xl border border-hairline bg-ivory p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Initial Variant &amp; Validated Media Asset
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-5">
              <input
                aria-label="SKU"
                required
                value={variantSku}
                onChange={(e) => setVariantSku(e.target.value)}
                placeholder="LP99-IVR-M"
                className="h-9 rounded-md border border-hairline bg-white px-2.5 font-mono text-xs"
              />
              <input
                aria-label="Color"
                required
                value={variantColor}
                onChange={(e) => setVariantColor(e.target.value)}
                placeholder="Ivory"
                className="h-9 rounded-md border border-hairline bg-white px-2.5 text-xs"
              />
              <select
                aria-label="Size"
                value={variantSize}
                onChange={(e) =>
                  setVariantSize(e.target.value as "S" | "M" | "L")
                }
                className="h-9 rounded-md border border-hairline bg-white px-2.5 text-xs"
              >
                <option value="S">Size S</option>
                <option value="M">Size M</option>
                <option value="L">Size L</option>
              </select>
              <input
                aria-label="Price PKR"
                type="number"
                min={100}
                required
                value={variantPrice}
                onChange={(e) => setVariantPrice(e.target.value)}
                placeholder="3600"
                className="h-9 rounded-md border border-hairline bg-white px-2.5 font-mono text-xs"
              />
              <input
                aria-label="Initial Stock"
                type="number"
                min={0}
                required
                value={variantStock}
                onChange={(e) => setVariantStock(e.target.value)}
                placeholder="4"
                className="h-9 rounded-md border border-hairline bg-white px-2.5 font-mono text-xs"
              />
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <input
                aria-label="Image path"
                value={imagePath}
                onChange={(e) => setImagePath(e.target.value)}
                placeholder="/images/products/fallback.svg"
                className="h-9 rounded-md border border-hairline bg-white px-2.5 font-mono text-xs"
              />
              <input
                aria-label="Image alt text"
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                placeholder="Descriptive alt text"
                className="h-9 rounded-md border border-hairline bg-white px-2.5 text-xs"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="h-4 w-4 accent-plum"
            />
            Feature on Home page
          </label>

          <div>
            <button
              type="submit"
              disabled={busyId === "create"}
              className="inline-flex h-10 items-center justify-center rounded-md bg-plum px-5 text-sm font-semibold text-ivory hover:bg-plum-hover disabled:opacity-50"
            >
              {busyId === "create" ? "Creating..." : "Create Style"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Product catalog list */}
      <div className="space-y-3">
        {products.map((product) => {
          const isOpen = expandedId === product.id;
          const totalStock = product.variants.reduce((s, v) => s + v.stock, 0);
          const minPrice = product.variants.reduce(
            (min, v) => Math.min(min, v.price_pkr),
            product.variants[0]?.price_pkr ?? 0,
          );

          return (
            <article
              key={product.id}
              className="rounded-2xl border border-hairline bg-cream p-4 sm:p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-xl font-semibold text-ink">
                      {product.name}
                    </h3>
                    <span className="font-mono text-xs text-muted">
                      /{product.slug}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[11px] uppercase ${
                        product.status === "published"
                          ? "border-available/30 bg-available/15 text-available"
                          : product.status === "archived"
                            ? "border-alert/30 bg-alert/10 text-alert"
                            : "border-plum/30 bg-blush text-plum"
                      }`}
                    >
                      {product.status}
                    </span>
                    {product.is_featured ? (
                      <span className="rounded-full bg-plum px-2 py-0.5 font-mono text-[11px] uppercase text-ivory">
                        Featured
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {product.category_name} · {product.fabric} ·{" "}
                    {product.variants.length} SKUs · {totalStock} units total ·
                    From {formatPkr(minPrice)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {product.status === "published" ? (
                    <Link
                      href={`/products/${product.slug}`}
                      target="_blank"
                      className="inline-flex h-9 items-center rounded-md border border-hairline bg-white px-3 text-xs font-medium text-ink hover:border-plum"
                    >
                      Preview ↗
                    </Link>
                  ) : null}
                  {product.status !== "published" ? (
                    <button
                      type="button"
                      disabled={busyId === product.id}
                      onClick={() =>
                        patchProduct(
                          product.id,
                          { status: "published" },
                          `Published "${product.name}".`,
                        )
                      }
                      className="inline-flex h-9 items-center rounded-md bg-available px-3 text-xs font-semibold text-ivory hover:opacity-90 disabled:opacity-50"
                    >
                      Publish
                    </button>
                  ) : null}
                  {product.status !== "archived" ? (
                    <button
                      type="button"
                      disabled={busyId === product.id}
                      onClick={() =>
                        patchProduct(
                          product.id,
                          { status: "archived" },
                          `Archived "${product.name}" (order history preserved).`,
                        )
                      }
                      className="inline-flex h-9 items-center rounded-md border border-alert/40 bg-white px-3 text-xs font-semibold text-alert hover:bg-alert/10 disabled:opacity-50"
                    >
                      Archive
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={busyId === product.id}
                    onClick={() =>
                      patchProduct(
                        product.id,
                        { isFeatured: !product.is_featured },
                        `Updated featured flag for "${product.name}".`,
                      )
                    }
                    className="inline-flex h-9 items-center rounded-md border border-hairline bg-white px-3 text-xs font-medium text-ink hover:border-plum disabled:opacity-50"
                  >
                    {product.is_featured ? "Unfeature" : "Feature"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : product.id)}
                    className="inline-flex h-9 items-center rounded-md border border-plum bg-ivory px-3 text-xs font-semibold text-plum hover:bg-blush"
                  >
                    {isOpen ? "Hide Details" : "Edit Prices & Images"}
                  </button>
                </div>
              </div>

              {isOpen ? (
                <div className="mt-4 space-y-4 border-t border-hairline pt-4">
                  <div>
                    <h4 className="font-mono text-xs font-semibold uppercase text-muted">
                      Variant Pricing (PKR)
                    </h4>
                    <div className="mt-2 grid gap-2 sm:grid-cols-3">
                      {product.variants.map((v) => (
                        <div
                          key={v.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-hairline bg-ivory px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-mono font-semibold text-ink">
                              {v.sku}
                            </p>
                            <p className="text-muted">
                              {v.color} · {v.size} · stock {v.stock}
                            </p>
                          </div>
                          <input
                            type="number"
                            min={100}
                            aria-label={`Price PKR for ${v.sku}`}
                            value={priceEdits[v.id] ?? String(v.price_pkr)}
                            onChange={(e) =>
                              setPriceEdits((prev) => ({
                                ...prev,
                                [v.id]: e.target.value,
                              }))
                            }
                            className="h-8 w-24 rounded border border-hairline bg-white px-2 text-right font-mono text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {product.images.length > 0 ? (
                    <div>
                      <h4 className="font-mono text-xs font-semibold uppercase text-muted">
                        Image Ordering
                      </h4>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {product.images.map((img) => (
                          <div
                            key={img.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-hairline bg-ivory px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-mono text-ink">
                                {img.path}
                              </p>
                              <p className="text-muted">{img.color}</p>
                            </div>
                            <label className="flex items-center gap-1.5 text-muted">
                              <span>Pos</span>
                              <input
                                type="number"
                                min={0}
                                value={
                                  imagePosEdits[img.id] ?? String(img.position)
                                }
                                onChange={(e) =>
                                  setImagePosEdits((prev) => ({
                                    ...prev,
                                    [img.id]: e.target.value,
                                  }))
                                }
                                className="h-8 w-14 rounded border border-hairline bg-white px-2 text-center font-mono text-xs"
                              />
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <button
                    type="button"
                    disabled={busyId === product.id}
                    onClick={() => saveVariantAndImageEdits(product)}
                    className="inline-flex h-9 items-center rounded-md bg-plum px-4 text-xs font-semibold text-ivory hover:bg-plum-hover disabled:opacity-50"
                  >
                    Save Price &amp; Image Changes
                  </button>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}

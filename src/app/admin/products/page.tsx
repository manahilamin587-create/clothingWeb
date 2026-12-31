import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireStaffPage } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  AdminProductsClient,
  type AdminProductItem,
} from "@/components/admin-products-client";

export const metadata: Metadata = {
  title: "Admin Products",
  description: "Manage Loom & Petal styles, variants, pricing, and image order.",
  robots: { index: false, follow: false },
};

async function AdminProductsContent() {
  await requireStaffPage();
  const supabase = await createServerSupabaseClient();

  const [catsRes, prodsRes, varsRes, imgsRes] = await Promise.all([
    supabase
      .from("categories")
      .select("id, slug, name")
      .order("sort_order", { ascending: true }),
    supabase
      .from("products")
      .select(
        "id, slug, name, category_id, fabric, cut_notes, description, status, is_featured",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("variants")
      .select("id, product_id, sku, color, size, price_pkr, stock")
      .order("sku", { ascending: true }),
    supabase
      .from("product_images")
      .select("id, product_id, color, path, alt, sort_position")
      .order("sort_position", { ascending: true }),
  ]);

  const categories = catsRes.data ?? [];
  const catNameById = new Map(categories.map((c) => [c.id, c.name]));

  const varsByProd = new Map<string, AdminProductItem["variants"]>();
  for (const v of varsRes.data ?? []) {
    const list = varsByProd.get(v.product_id) ?? [];
    list.push(v);
    varsByProd.set(v.product_id, list);
  }

  const imgsByProd = new Map<string, AdminProductItem["images"]>();
  for (const img of imgsRes.data ?? []) {
    const list = imgsByProd.get(img.product_id) ?? [];
    list.push({
      id: img.id,
      color: img.color,
      path: img.path,
      alt: img.alt,
      position: img.sort_position,
    });
    imgsByProd.set(img.product_id, list);
  }

  const products: AdminProductItem[] = (prodsRes.data ?? []).map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    category_id: p.category_id,
    fabric: p.fabric,
    description: p.description,
    status: p.status as "draft" | "published" | "archived",
    is_featured: p.is_featured,
    category_name: catNameById.get(p.category_id) ?? "Collection",
    variants: varsByProd.get(p.id) ?? [],
    images: imgsByProd.get(p.id) ?? [],
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
            Staff Operations · Catalog Management
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-plum">
            Products &amp; Collections
          </h1>
          <p className="mt-1 text-sm text-muted">
            {products.length} total styles (
            {products.filter((p) => p.status === "published").length} published,{" "}
            {products.filter((p) => p.status === "draft").length} draft,{" "}
            {products.filter((p) => p.status === "archived").length} archived).
          </p>
        </div>

        <Link
          href="/admin"
          className="inline-flex h-10 items-center justify-center rounded-md border border-hairline bg-cream px-4 text-sm font-medium text-ink hover:border-plum"
        >
          ← Owner Dashboard
        </Link>
      </div>

      <AdminProductsClient categories={categories} products={products} />
    </div>
  );
}

export default function AdminProductsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-cream" />}
      >
        <AdminProductsContent />
      </Suspense>
    </div>
  );
}

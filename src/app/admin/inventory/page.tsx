import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireStaffPage } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  AdminInventoryClient,
  type InventorySkuRow,
  type StockMoveRow,
} from "@/components/admin-inventory-client";

export const metadata: Metadata = {
  title: "Admin Inventory",
  description: "Track SKU stock, low-stock alerts, sold-out items, and preview CSV imports.",
  robots: { index: false, follow: false },
};

async function AdminInventoryContent() {
  await requireStaffPage();
  const supabase = await createServerSupabaseClient();

  const [prodsRes, varsRes, movesRes] = await Promise.all([
    supabase.from("products").select("id, name, status"),
    supabase
      .from("variants")
      .select("id, product_id, sku, color, size, price_pkr, stock")
      .order("sku", { ascending: true }),
    supabase
      .from("stock_moves")
      .select("id, variant_id, quantity_delta, reason, actor_id, created_at")
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  const prodById = new Map(
    (prodsRes.data ?? []).map((p) => [p.id, { name: p.name, status: p.status }]),
  );

  const skuByVariantId = new Map<string, string>();
  const rows: InventorySkuRow[] = (varsRes.data ?? []).map((v) => {
    skuByVariantId.set(v.id, v.sku);
    const prod = prodById.get(v.product_id);
    return {
      variantId: v.id,
      sku: v.sku,
      productName: prod?.name ?? "Unknown style",
      productStatus: prod?.status ?? "draft",
      color: v.color,
      size: v.size,
      pricePkr: v.price_pkr,
      stock: v.stock,
    };
  });

  const recentMoves: StockMoveRow[] = (movesRes.data ?? []).map((m) => ({
    id: m.id,
    sku: skuByVariantId.get(m.variant_id) ?? m.variant_id.slice(0, 8),
    quantityDelta: m.quantity_delta,
    reason: m.reason,
    actorId: m.actor_id,
    createdAt: m.created_at,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
            Staff Operations · Inventory Ledger
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-plum">
            Inventory Management
          </h1>
          <p className="mt-1 text-sm text-muted">
            Review low-stock (1–2 units) and sold-out SKUs, apply audited
            adjustments, and preview CSV updates safely.
          </p>
        </div>

        <Link
          href="/admin"
          className="inline-flex h-10 items-center justify-center rounded-md border border-hairline bg-cream px-4 text-sm font-medium text-ink hover:border-plum"
        >
          ← Owner Dashboard
        </Link>
      </div>

      <AdminInventoryClient rows={rows} recentMoves={recentMoves} />
    </div>
  );
}

export default function AdminInventoryPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-cream" />}
      >
        <AdminInventoryContent />
      </Suspense>
    </div>
  );
}

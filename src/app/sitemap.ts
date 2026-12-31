import type { MetadataRoute } from "next";
import { fetchAllPublishedProducts, fetchCategories } from "@/lib/catalog";

function getSiteOrigin(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:3100").replace(
    /\/+$/,
    "",
  );
}

/**
 * Dynamic sitemap (Task 4.6).
 * Includes ONLY public storefront routes, categories, and published products.
 * Drafts, archived products, and private/auth/checkout/admin routes are strictly excluded.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  const staticPaths = [
    "",
    "/shop",
    "/help",
    "/shipping",
    "/returns",
    "/about",
    "/contact",
  ];

  const entries: MetadataRoute.Sitemap = staticPaths.map((p) => ({
    url: `${origin}${p}`,
    changeFrequency: p === "" || p === "/shop" ? "daily" : "monthly",
    priority: p === "" ? 1.0 : p === "/shop" ? 0.9 : 0.6,
  }));

  try {
    const [categories, products] = await Promise.all([
      fetchCategories(),
      fetchAllPublishedProducts(),
    ]);

    for (const cat of categories) {
      entries.push({
        url: `${origin}/collections/${cat.slug}`,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }

    for (const product of products) {
      if (product.status !== "published") continue;
      entries.push({
        url: `${origin}/products/${product.slug}`,
        changeFrequency: "daily",
        priority: 0.85,
      });
    }
  } catch {
    // Return static paths safely if database is temporarily unreachable during static analysis
  }

  return entries;
}

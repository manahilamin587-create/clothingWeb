import type { MetadataRoute } from "next";

function getSiteOrigin(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:3100").replace(
    /\/+$/,
    "",
  );
}

/**
 * Robots rules (Task 4.6 & 4.9).
 * Demo instances stay completely out of search engines; production instances
 * allow public catalog indexing while disallowing private/admin/checkout/tracking routes.
 */
export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();
  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

  if (isDemo) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
      sitemap: `${origin}/sitemap.xml`,
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/shop", "/collections/", "/products/", "/help", "/shipping", "/returns", "/about", "/contact"],
      disallow: [
        "/admin",
        "/account",
        "/api",
        "/auth",
        "/cart",
        "/checkout",
        "/track",
        "/pay",
        "/wishlist",
      ],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}

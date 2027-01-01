/**
 * Resolves the canonical public origin for metadata, Open Graph URLs,
 * sitemap, robots.txt, and JSON-LD without hardcoding localhost in production.
 *
 * Priority:
 * 1. Explicit NEXT_PUBLIC_APP_URL (recommended on Vercel & custom domains)
 * 2. VERCEL_PROJECT_PRODUCTION_URL (automatic on Vercel production)
 * 3. VERCEL_URL (automatic on Vercel preview deployments)
 * 4. Local development fallback (http://127.0.0.1:3100)
 */
export function getSiteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    const withProto = /^https?:\/\//i.test(vercelProd)
      ? vercelProd
      : `https://${vercelProd}`;
    return withProto.replace(/\/+$/, "");
  }

  const vercelPreview = process.env.VERCEL_URL?.trim();
  if (vercelPreview) {
    const withProto = /^https?:\/\//i.test(vercelPreview)
      ? vercelPreview
      : `https://${vercelPreview}`;
    return withProto.replace(/\/+$/, "");
  }

  return "http://127.0.0.1:3100";
}

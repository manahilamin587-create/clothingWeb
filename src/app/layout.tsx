import type { Metadata } from "next";
import { Suspense } from "react";
import {
  Cormorant_Garamond,
  DM_Sans,
  JetBrains_Mono,
} from "next/font/google";
import { MiniBagDrawer } from "@/components/mini-bag-drawer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StoreProvider } from "@/components/store-provider";
import { getSiteOrigin } from "@/lib/site-url";
import { fetchPublicStoreRules } from "@/lib/store-rules";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

const SITE_URL = getSiteOrigin();
const IS_DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Loom & Petal — Lahore Ready-to-Wear",
    template: "%s | Loom & Petal",
  },
  description:
    "Loom & Petal is a contemporary Pakistani ready-to-wear boutique featuring breathable cotton, lawn, cambric, and linen silhouettes.",
  alternates: {
    canonical: "/",
  },
  robots: IS_DEMO_MODE
    ? { index: false, follow: false }
    : { index: true, follow: true },
  openGraph: {
    type: "website",
    siteName: "Loom & Petal",
    locale: "en_PK",
    title: "Loom & Petal — Lahore Ready-to-Wear",
    description:
      "Contemporary Pakistani ready-to-wear kurtas, two-piece sets, shirts, and trousers in breathable cotton, lawn, cambric, and linen.",
    images: [
      {
        url: "/images/campaign/hero-summer-loom.webp",
        width: 1921,
        height: 819,
        alt: "Loom & Petal — The Summer Loom editorial campaign",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Loom & Petal — Lahore Ready-to-Wear",
    description:
      "Contemporary Pakistani ready-to-wear kurtas, two-piece sets, shirts, and trousers in PKR.",
    images: ["/images/campaign/hero-summer-loom.webp"],
  },
};

async function HeaderWithRules() {
  const rules = await fetchPublicStoreRules();
  const promoText = rules.activePromo
    ? `Code ${rules.activePromo.code} for ${rules.activePromo.percentage}% off`
    : null;
  return (
    <SiteHeader
      deliverySummary={rules.deliverySummary}
      promoSummary={promoText}
    />
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${dmSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-ivory text-ink">
        <StoreProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-plum focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ivory"
          >
            Skip to main content
          </a>
          <Suspense fallback={<div className="h-[92px] border-b border-hairline bg-ivory" />}>
            <HeaderWithRules />
          </Suspense>
          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 focus:outline-none"
          >
            {children}
          </main>
          <div id="site-footer-sentinel">
            <Suspense fallback={<footer className="h-48 border-t border-hairline bg-cream" />}>
              <SiteFooter />
            </Suspense>
          </div>
          <MiniBagDrawer />
        </StoreProvider>
      </body>
    </html>
  );
}

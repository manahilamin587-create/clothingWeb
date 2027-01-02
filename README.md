# Loom & Petal — Full-Stack Ready-to-Wear E-Commerce Platform

[![Live Demo](https://img.shields.io/badge/Live_Demo-loom--and--petal--tau.vercel.app-4A1D33?style=for-the-badge&logo=vercel&logoColor=FAF6F0)](https://loom-and-petal-tau.vercel.app)

![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-27_Tests-6E9F18?style=flat-square&logo=vitest&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-E2E_Verified-2EAD33?style=flat-square&logo=playwright&logoColor=white)

**Loom & Petal** is a full-stack, mobile-first ready-to-wear clothing e-commerce platform and store operations console built for a fictional Lahore apparel label. It demonstrates production-grade shopping, editorial storefront design, server-authoritative pricing, concurrency-safe inventory locking, Cash on Delivery (COD) order fulfillment, return inspection, and role-based store administration in Pakistani Rupees (PKR).

![Loom & Petal Editorial Homepage](docs/screenshots/homepage.png)

> **Demo Disclosure:** Loom & Petal is an independent portfolio demonstration project. All products, pricing, accounts, and orders use synthetic data. Featured product and campaign visuals are AI-generated portfolio concept assets (not real physical garment photography). Online checkout uses an isolated server-side payment simulator (no real charges or card collection), and transactional notifications are captured in a local database mail inbox rather than sent to external recipients.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Business Problem & Solution](#2-business-problem--solution)
3. [Live Demo](#3-live-demo)
4. [Website Preview](#4-website-preview)
5. [Customer-Facing Features](#5-customer-facing-features)
6. [Admin Dashboard Features](#6-admin-dashboard-features)
7. [Technology Stack](#7-technology-stack)
8. [System Architecture](#8-system-architecture)
9. [Database Architecture & Relationships](#9-database-architecture--relationships)
10. [Authentication & Security](#10-authentication--security)
11. [Shopping Cart & Checkout Workflow](#11-shopping-cart--checkout-workflow)
12. [Inventory & Order Management](#12-inventory--order-management)
13. [Responsive Design & Accessibility](#13-responsive-design--accessibility)
14. [Installation & Local Setup](#14-installation--local-setup)
15. [Environment Variable Configuration](#15-environment-variable-configuration)
16. [Testing & Quality Assurance](#16-testing--quality-assurance)
17. [Deployment Instructions](#17-deployment-instructions)
18. [Current Limitations & Future Enhancements](#18-current-limitations--future-enhancements)
19. [Author](#19-author)

---

## 1. Project Overview

Loom & Petal solves the full operational loop of an apparel boutique:

- **For shoppers:** Browse kurtas, two-piece sets, shirts, and trousers by exact color and size availability, view garment measurements in centimetres, apply promo codes with transparent PKR delivery rules, and complete Cash on Delivery checkout without creating an account.
- **For store owners:** Manage catalog publishing, variant-level SKU stock, low-stock alerts, promotions, order packing/dispatch with courier tracking, COD cash confirmation, cancellations, and resellable vs. damaged return inspections from a protected `/admin` workspace.

---

## 2. Business Problem & Solution

| Common Apparel Store Challenge | Implemented Solution in Loom & Petal |
| --- | --- |
| **Overselling the last item in stock** when two shoppers check out simultaneously | Single atomic PostgreSQL checkout transaction (`place_order_tx`) locks variant rows in deterministic ID order (`FOR UPDATE`), preventing negative stock and race conditions. |
| **Duplicate orders on slow mobile networks** from double-taps or dropped responses | Pre-commit `HttpOnly` guest session verification (`/api/checkout/session`) paired with persistent idempotent attempt keys (`checkout_attempts`) and advisory transaction locking so retries return the original order safely. |
| **Cart abandonment from forced account creation & hidden shipping costs** | Guest-first Cash on Delivery checkout with real-time server order summaries showing subtotal, promo discount, and city-based PKR delivery upfront. |
| **Inaccurate COD revenue reporting** when delivered orders have not been paid yet | Fulfillment (`placed` → `packed` → `shipped` → `delivered`) and payment (`unpaid` → `paid`) are tracked independently; Net Collected counts only confirmed payments minus reconciled refunds. |
| **Historical orders changing when catalog prices are edited** | Every order writes immutable `order_items` snapshots (SKU, title, color, size, unit price) so future catalog edits never alter past receipts. |

---

## 3. Live Demo

**[Launch Live Storefront → https://loom-and-petal-tau.vercel.app](https://loom-and-petal-tau.vercel.app)**

- **Deployment:** Publicly hosted on Vercel (Hobby tier) connected to an isolated Supabase demo project (`loom-store-dev`) with `23` published styles (`98` published WebP assets) and automated `pg_cron` background sweeps.
- **Public Portfolio Safety Mode:** Deployed with `NEXT_PUBLIC_DEMO_MODE=true` and `NEXT_PUBLIC_PUBLIC_DEMO_STRICT=true` so visitors can freely browse the catalog, filter by color/size/fabric, save favorites, apply `WELCOME10`, and complete safe Cash on Delivery test checkout using pre-filled synthetic buyer details—without collecting real personal data, real payments, or exposing `/admin` operations.
- **Deployment Guide:** Full environment setup and rollback checklist in [docs/deployment-checklist.md](docs/deployment-checklist.md).

---

## 4. Website Preview

> *Note on media assets: The screenshots below were captured from the live local production build using synthetic demo data. All 23 published styles (46 colourways, 92 front+detail WebPs) and all 6 editorial campaign banners use AI-generated portfolio concept imagery (`ai_generated_concept`, tracked in [docs/missing-media-assets.md](docs/missing-media-assets.md)). Draft style `rida-summer-pants` remains unpublished and private.*

### Storefront — Editorial Homepage & Mobile Layout

| Desktop Homepage (1440 px) | Mobile Homepage (390 px) |
| --- | --- |
| ![Desktop Homepage](docs/screenshots/homepage.png) | ![Mobile Homepage](docs/screenshots/mobile-responsive.png) |

<details>
<summary>View full-length desktop homepage editorial scroll</summary>

![Full Desktop Homepage](docs/screenshots/homepage-full.png)

</details>

### Product Discovery — Catalog & Product Detail

| Product Catalog (`/shop`) | Product Detail (`/products/noor-cotton-kurta`) |
| --- | --- |
| ![Product Catalog](docs/screenshots/catalog.png) | ![Product Detail](docs/screenshots/product-detail.png) |

### Purchasing Flow — Bag & Guest Checkout

| Shopping Bag (`/cart`) | Guest Checkout (`/checkout`) |
| --- | --- |
| ![Shopping Bag](docs/screenshots/cart.png) | ![Guest Checkout](docs/screenshots/checkout.png) |

### Owner Operations — Dashboard, Inventory & Order Queue

| Store Health Dashboard (`/admin`) | Inventory & Low-Stock Ledger (`/admin/inventory`) |
| --- | --- |
| ![Admin Dashboard](docs/screenshots/admin-dashboard.png) | ![Admin Inventory](docs/screenshots/admin-inventory.png) |

![Admin Order Queue](docs/screenshots/admin-orders.png)

---

## 5. Customer-Facing Features

- **Editorial Homepage (`/`):** Full-width campaign hero with dynamic featured CTA (linked to live in-stock inventory with automatic fallback), four photographic category tiles, curated featured collection, verandah editorial feature banner, new arrivals, brand story, and dynamic delivery/promotion summaries.
- **Variant-Accurate Catalog (`/shop`, `/collections/[slug]`):** Frameless 4:5 editorial product cards with hover detail-view switching, interactive on-card color swatch previews, quick-view modal with mandatory size selection, breadcrumb navigation, case-insensitive search, and combined color/size/fabric/price/in-stock filters matched against the exact same variant.
- **Rich Product Detail (`/products/[slug]`):** High-resolution color-switched gallery with touch swipe on mobile and keyboard-accessible full-screen zoom lightbox, per-color size availability, sticky mobile Add to Bag bar, keyboard-accessible Size Guide modal in centimetres, collapsible Fabric/Care/Shipping accordions, related styles, and recently viewed products. Draft and archived slugs return true HTTP `404`.
- **Favorites & Persistent Bag (`/wishlist`, `/cart`):** Slide-out shopping bag drawer and full cart page with live free-shipping progress bar, local guest storage that merges cleanly once on sign-in without duplicating quantities, undo-remove recovery, polite toast notifications, and live stale-stock/price conflict detection before checkout.
- **Guest-First Checkout & Order Tracking (`/checkout`, `/track/[token]`, `/account/orders`):** Client and server validation, one-click synthetic demo details, review screen with edit links, COD and clearly labeled test payment simulator (`/pay/simulator/[providerRef]`), private digest-only tracking links (`noindex`, `no-referrer`, street address hidden), signed-in order history, pre-dispatch cancellations, and 7-day return requests.
- **SEO & Discovery:** Dynamic `/sitemap.xml` (published products only; drafts and private routes excluded), `/robots.txt`, canonical links, Open Graph metadata, and `Product` + `Offer` JSON-LD structured data matching visible PKR pricing and availability.

---

## 6. Admin Dashboard Features

All `/admin` routes and `/api/admin/*` endpoints enforce server-side verification against `public.staff_members` plus PostgreSQL Row-Level Security (RLS).

- **Store Health Dashboard (`/admin`):** Date-filtered reporting with explicit separation between **Demo / Test Transactions** and **Real Live Reporting**, tracking Total Placed Orders, Open COD (uncollected), Confirmed Collections, Confirmed Refunds, **Net Collected** (`Paid − Reconciled Refunds`), and low-stock / sold-out SKU counts.
- **Order Fulfillment & Returns Console (`/admin/orders`, `/admin/orders/[id]`):** Filter by status, order number, or date; inspect immutable item snapshots, private shipping details, local inbox receipts, payment attempts, and timestamped audit timelines; mark `packed`, `shipped` (requiring courier and tracking reference), and `delivered`; confirm COD cash collection separately; cancel pre-dispatch orders with idempotent single stock restoration; inspect returned items as `resellable` (restores stock once) or `damaged` (keeps off sale); record and reconcile refunds; and monitor background worker sweeps.
- **Product Management (`/admin/products`):** Create, edit, preview, publish, and archive styles (hard deletes blocked with HTTP `409` to preserve historical order records), manage featured status, update variant PKR prices, reorder product images, and validate media types/dimensions.
- **Inventory Management (`/admin/inventory`):** Dedicated **Low-Stock (1–2 units)** (`24` SKUs on fresh seed) and **Sold-Out (0 units)** (`17` SKUs) tabs, mandatory-reason audited stock adjustments (`stock_moves`), and a read-only **Preview-Only CSV Import Validator** that reports duplicate SKUs and invalid rows without modifying the database.
- **Promotions, Shipping & Incident Controls (`/admin/settings`):** Edit delivery fees, free-shipping thresholds, supported cities, promo codes (displayed in Pakistan Standard Time `PKT`, stored in `UTC`), homepage hero copy, and an **Emergency Checkout Pause** switch (`HTTP 503`) that safely halts new orders while preserving shopper bags. Every edit is logged in `audit_logs`.

---

## 7. Technology Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend & Full-Stack Framework | **Next.js 16.5 (App Router)**, **React 19**, **TypeScript 5** | Server Components, Route Handlers, SSR/SEO metadata, middleware proxy |
| Styling & Typography | **Tailwind CSS 4**, Cormorant Garamond, DM Sans, JetBrains Mono | Mobile-first warm ivory/plum palette, accessible focus states, reduced motion support |
| Database, Auth & Storage | **Supabase (PostgreSQL)**, `@supabase/supabase-js`, `@supabase/ssr` | Relational catalog/order schema, atomic SQL RPCs, Row-Level Security, Auth |
| Validation & Security | **Zod 4**, Node `crypto` (SHA-256 & HMAC) | Strict input validation, signed payment webhooks, digest-only tracking tokens, rate limiting |
| Testing & CI | **Vitest 5**, **Playwright 1.66**, **ESLint 10**, **GitHub Actions** | Unit tests, multi-viewport E2E browser automation (`360 px` & `1440 px`), CI build gate |

---

## 8. System Architecture

```mermaid
flowchart TD
    Browser["Shopper / Staff Browser (Mobile 360px & Desktop 1440px)"]
    Proxy["Next.js Proxy Middleware & Security Headers"]
    RSC["App Router Server Components (Storefront & /admin)"]
    API["Next.js API Route Handlers (/api/quote, /api/orders, /api/admin/*, /api/payments/*)"]
    Cron["Authenticated Worker Endpoint (/api/cron/sweep)"]
    UserClient["Customer/Staff Supabase Client (RLS Enforced)"]
    AdminClient["Server-Only Service Role Client (No Browser Session)"]
    PG["PostgreSQL + Atomic SECURITY DEFINER RPCs + RLS Policies"]
    Outbox["Transactional Outbox & Local Mail Inbox"]

    Browser --> Proxy
    Proxy --> RSC
    Proxy --> API
    Cron --> AdminClient
    RSC --> UserClient
    API --> UserClient
    API --> AdminClient
    UserClient --> PG
    AdminClient --> PG
    PG --> Outbox
```

---

## 9. Database Architecture & Relationships

```mermaid
erDiagram
    categories ||--o{ products : contains
    products ||--o{ variants : has
    products ||--o{ product_images : displays
    variants ||--o{ stock_moves : tracks
    variants ||--o{ order_items : referenced_by

    orders ||--o{ order_items : snapshots
    orders ||--o{ order_events : logs
    orders ||--o{ order_tracking_tokens : authorizes
    orders ||--o{ payment_attempts : initiates
    orders ||--o{ notification_outbox : queues
    orders ||--o{ returns : receives
    orders ||--o{ refunds : reconciles

    payment_attempts ||--o{ payment_events : deduplicates
    returns ||--o{ return_items : inspects
    checkout_attempts }o--|| orders : idempotency_links

    coupons {
        text code PK
        int percentage
        timestamptz starts_at
        timestamptz ends_at
        bool enabled
    }
    shipping_rules {
        text city PK
        int fee_pkr
        int free_threshold_pkr
        bool enabled
    }
    store_settings {
        text id PK
        bool checkout_paused
        text hero_title
    }
```

Key database guarantees enforced by 12 additive migrations (`supabase/migrations/20261231000001`–`20270101000012`):
- Non-negative stock & prices, unique SKU and `(product_id, color, size)` constraints.
- Strict Row-Level Security across all tables: public reads limited to published catalog records, customers isolated to their own rows, and direct shopper writes blocked on orders, stock, prices, payments, and staff tables.
- Privileged payment mutation (`process_payment_event_tx`), outbox processing (`process_outbox_batch_tx`), and hold-release (`release_expired_holds_tx`, `scheduled_worker_sweep_tx`) RPCs are revoked from `PUBLIC`, `anon`, and `authenticated`, and granted exclusively to `service_role`.

---

## 10. Authentication & Security

- **Server-Verified Identity:** Protected pages and API routes validate the session via `supabase.auth.getUser()` on the server rather than trusting unverified cookies.
- **Default-Deny Staff Authorization:** Admin privileges are stored exclusively in server-managed `public.staff_members` and enforced both in Next.js server guards and PostgreSQL RLS (`private.is_staff()`). Regular customers receive HTTP `403` on staff endpoints and cannot self-escalate.
- **Privacy-Safe Guest Tracking:** Guest tracking URLs (`/track/[token]`) store only a 64-char SHA-256 digest in PostgreSQL, expire after 30 days, set `noindex` and `Referrer-Policy: no-referrer`, disable shared caching (`Cache-Control: no-store`), and hide full street addresses and emails.
- **Payment & Request Hardening:** Same-origin mutation checks, sliding-window rate limiting, HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), HMAC-SHA256 webhook signature verification using server-only secrets, and strict synthetic-only validation when `NEXT_PUBLIC_PUBLIC_DEMO_STRICT=true`.

---

## 11. Shopping Cart & Checkout Workflow

```mermaid
sequenceDiagram
    participant Shopper
    participant CheckoutUI as Checkout Page (/checkout)
    participant SessionAPI as GET /api/checkout/session
    participant QuoteAPI as POST /api/quote
    participant OrderAPI as POST /api/orders
    participant DB as PostgreSQL (place_order_tx)

    Shopper->>CheckoutUI: Opens checkout with bag items
    CheckoutUI->>SessionAPI: Establish & confirm HttpOnly guest session cookie
    CheckoutUI->>QuoteAPI: Request authoritative PKR quote & stock check
    QuoteAPI-->>CheckoutUI: Subtotal, discount, delivery, total & conflict flags
    Shopper->>CheckoutUI: Reviews order & clicks Place Order
    CheckoutUI->>OrderAPI: POST items, details, quoted total & persistent attemptKey
    OrderAPI->>DB: Advisory lock (scope, attemptKey) + FOR UPDATE variants
    DB-->>OrderAPI: Atomic commit (201) or exact idempotent replay (200)
    OrderAPI-->>CheckoutUI: Order reference + private /track/[token] URL
    CheckoutUI-->>Shopper: Clears bag on confirmed success & shows tracking view
```

- **Shared Pricing Rules (Integer PKR):**
  - `WELCOME10` applies 10% off the merchandise subtotal, rounded once half-up (`floor((subtotal * 10 + 50) / 100)`).
  - Delivery is **PKR 250** when discounted merchandise value is below **PKR 7,000**, and **PKR 0 (Free)** at **PKR 7,000 or more** across Lahore, Karachi, and Islamabad.
  - Stale prices or expired promotions between quote and order placement return HTTP `409`, refresh the summary, and keep the shopper's bag intact.

---

## 12. Inventory & Order Management

- **Online Reservation Holds:** Simulated online test orders hold inventory for 15 minutes (`reservation_expires_at`). Unpaid or expired online orders are blocked from both packing and shipping in both PostgreSQL and the admin UI.
- **Automated Sweeps (`pg_cron` every 5 minutes):** Migration `20270101000012_schedule_worker_sweep_cron.sql` automatically enables `pg_cron` and registers an idempotent job (`loom_scheduled_worker_sweep`) running `SELECT public.scheduled_worker_sweep_tx();` every **5 minutes** (`*/5 * * * *`) inside Supabase Postgres to deliver pending local outbox receipts and release expired holds once, logging each execution in `public.worker_runs`. The `GET` / `POST /api/cron/sweep` endpoint (authenticated via `Authorization: Bearer <CRON_SECRET>`) remains available for manual triggers or environments without `pg_cron`—do not configure a second overlapping external scheduler while `loom_scheduled_worker_sweep` is active.
- **Cancellations & Returns:** Pre-dispatch cancellations restore stock exactly once (duplicate cancel requests are idempotent). Delivered orders allow 7-day return requests capped to remaining returnable quantity; staff inspect returned items individually as `resellable` (`+qty` stock restored once) or `damaged` (kept off sale).

---

## 13. Responsive Design & Accessibility

- **Mobile-First Layouts:** Verified with zero horizontal scroll and non-truncating brand navigation across `320 px`, `360 px`, `375 px`, `390 px`, `414 px`, `768 px`, `1024 px`, `1280 px`, `1440 px`, and `1920 px` viewports. On `390 px` mobile screens, the hero garment image sits cleanly above the fold (`105 px` top offset) with `44 px` touch targets on colour swatches and primary actions.
- **Accessibility Practices:** Skip-to-content link, semantic landmarks, visible `:focus-visible` outlines, keyboard-operable mobile drawer and Size Guide dialog (Escape closes and returns focus), `aria-invalid` and `role="alert"` form errors, explicit color names beside swatches, descriptive alt text, and `prefers-reduced-motion` support.

---

## 14. Installation & Local Setup

### Prerequisites
- **Node.js 22+** (verified on `v24.19.0`) and **npm 10+**
- A **Supabase project** (isolated cloud development project, or local Docker + Supabase CLI)

### Quick Start

```bash
# 1. Clone the repository and install locked dependencies
git clone https://github.com/manahilamin587-create/clothingWeb.git loom-store
cd loom-store
npm ci

# 2. Configure environment variables
cp .env.example .env.local
# Edit .env.local with your isolated Supabase project credentials

# 3. Apply database migrations (12 files: 20261231000001 through 20270101000012)
# Option A (Local Docker Supabase):
npx supabase start
npx supabase db reset

# Option B (Remote dev Supabase project):
npx supabase link --project-ref <your-dev-project-ref>
npx supabase db push

# 4. Seed the sample catalog (all 98 published WebP concept images are already included in public/images/)
npm run seed

# 5. Start the application (port 3100 avoids conflicts with other local services)
npm run dev -- -H 127.0.0.1 -p 3100
```

Open [http://127.0.0.1:3100](http://127.0.0.1:3100) and verify health at `http://127.0.0.1:3100/api/health`.

### Granting a Local Owner Account
1. Register a test user at `/auth/sign-up` and confirm the account in Supabase Auth.
2. Grant owner access via the server-only script:
   ```bash
   npm run staff:grant-owner -- <verified-auth-user-uuid>
   ```
3. Sign in at `/auth/sign-in` and open `/admin`.

---

## 15. Environment Variable Configuration

Copy `.env.example` to `.env.local` (never commit `.env.local` or secret values).

| Variable | Scope | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public | Base URL for canonical links, sitemap, and Open Graph metadata |
| `NEXT_PUBLIC_DEMO_MODE` | Public | `"true"` keeps demo banners, `noindex`, and isolated test payment simulator enabled |
| `NEXT_PUBLIC_PUBLIC_DEMO_STRICT` | Public | `"true"` locks public preview to synthetic buyer data and disables public sign-up, contact writes, password reset, and staff edits |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Supabase publishable/anon key (safe for browser with RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Required for `/api/payments/webhook`, `/api/payments/simulator`, `/api/cron/sweep`, and CLI seed scripts |
| `TRACKING_TOKEN_SECRET` | **Server-only** | Random 32+ byte secret for HMAC payment event signing (required in non-test environments) |
| `CRON_SECRET` | **Server-only** | Bearer token authenticating `GET` / `POST /api/cron/sweep` |
| `DATABASE_URL` | **Server-only** | Optional direct Postgres URL for local backup/admin tooling |

---

## 16. Testing & Quality Assurance

| Suite | Command | Coverage |
| --- | --- | --- |
| Full Release Gate | `npm run release:check` | Runs ESLint, `next typegen && tsc --noEmit`, Vitest unit tests, and production `next build` |
| Unit Tests | `npm test` | `27` tests across `6` files (PKR half-up pricing, variant filters, CSV validation, media/concept resolution, dashboard Net Collected math, PKT/UTC conversion, Vercel URL origin resolution, strict multi-city demo profiles, `WELCOME10` & free-shipping thresholds) |
| Browser E2E Tests (Normal Mode) | `npm run test:e2e` | Playwright suite across `360 px` mobile and `1440 px` desktop (`26` active tests covering catalog, colour filters, PDP, sticky mobile purchase bar, mini-bag persistence, city-synced checkout, mobile checkout scrolling, keyboard accessibility, SEO/JSON-LD, health & access guards) |
| Browser E2E Tests (Strict Public Demo) | `npm run test:e2e:strict` | Playwright suite with `NEXT_PUBLIC_PUBLIC_DEMO_STRICT=true` across `390 px` mobile and `1440 px` desktop (`5` active non-mutating tests verifying strict contact lock, read-only demo buyer fields, Lahore/Karachi/Islamabad address & quote synchronization, mobile scrolling, sticky bar, and multi-viewport responsiveness) |
| Media Manifest Check | `npm run media:check` | Validates all `46` published style/color pairs (`92` front+detail slots) and `6` campaign slots for broken paths, duplicates, and provenance (`92/92` product WebPs + `6/6` campaign WebPs integrated as `ai_generated_concept`; `0` published SVG placeholders remaining) |
| Backup & Restore Drill | `npm run backup:demo && npm run verify:backup` | Exports catalog/rules and media separately, then verifies isolated restore counts and media integrity |
| Dependency Security | `npm audit --omit=dev` | Production dependency vulnerability scan (`0` vulnerabilities) |

Detailed sanitized verification records are available in:
- [docs/phase-1-permission-evidence.md](docs/phase-1-permission-evidence.md) — 26-check 4-session RLS & Storage matrix
- [docs/phase-3-acceptance-evidence.md](docs/phase-3-acceptance-evidence.md) — Concurrency, idempotency, webhook, cancellation & return proof
- [docs/phase-4-release-evidence.md](docs/phase-4-release-evidence.md) — Operations console, accessibility, SEO, security & 3-run mobile lab speed results
- [docs/recovery-runbook.md](docs/recovery-runbook.md) — Backup/restore procedure, emergency checkout pause & rollback limits
- [docs/owner-guide.md](docs/owner-guide.md) — Day-to-day store operator handbook & launch checklist

---

## 17. Deployment Instructions

Automated CI runs lint, type checking, unit tests, and production build on every push via [.github/workflows/ci.yml](.github/workflows/ci.yml).

To deploy a public preview on Vercel with a dedicated demo Supabase project:
1. Push all migrations (`supabase/migrations/20261231000001`–`20270101000012`) to a dedicated preview Supabase project and run `npm run seed`.
2. Import this repository in Vercel (`Next.js` preset, Node.js `22.x`, build command `npm run build`) and configure all public and server-only environment variables with `NEXT_PUBLIC_DEMO_MODE=true` and `NEXT_PUBLIC_PUBLIC_DEMO_STRICT=true`.
3. Configure your deployed domain under Supabase **Authentication → URL Configuration** (`Site URL` and `/auth/callback` redirect URL).
4. Migration `20270101000012_schedule_worker_sweep_cron.sql` automatically schedules the `loom_scheduled_worker_sweep` `pg_cron` job every **5 minutes** (`*/5 * * * *`) inside Supabase Postgres. Do **not** add an overlapping Vercel Cron or external scheduler unless you intentionally unschedule the `pg_cron` job first.
5. Complete the post-deploy verification checklist in [docs/deployment-checklist.md](docs/deployment-checklist.md).

---

## 18. Current Limitations & Future Enhancements

### Current Demo Boundaries (Not Authorized for Live Commercial Sales Without Launch Work)
- **Simulated Online Payments:** Online checkout uses a local server-signed test simulator (`online_sim`). Live sales require merchant approval and integration of a real payment gateway (such as Safepay or Stripe) with verified production webhooks and settlement reconciliation.
- **Local Email Capture:** Transactional notifications are written to `public.local_mail_inbox` instead of sent via a live SMTP or email API domain.
- **Demo Concept Imagery:** All `23` published styles (`92` front+detail WebPs) and `6` campaign banners use AI-generated portfolio concept visuals (`approvedForPortfolio: false`), and optional back views (`46` colourways) are not included. Replace all concept imagery with verified photography of actual physical garments before commercial launch (tracked in [docs/missing-media-assets.md](docs/missing-media-assets.md)).
- **Manual Courier Booking:** Staff enter courier names and tracking codes manually; automated courier API booking is out of scope for this demo.

### Planned Future Enhancements
- Licensed garment photography replacement (WebP/AVIF front, detail, back, and lifestyle shots).
- Live payment gateway sandbox & courier API adapters.
- Verified-purchase customer reviews with moderation and opt-in restock alerts.
- Bilingual English and Urdu (RTL) storefront support.

---

## 19. Author

**Manahil Amin**  
Full Stack Web Developer  
GitHub: [https://github.com/manahilamin587-create](https://github.com/manahilamin587-create)

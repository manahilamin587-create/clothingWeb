# Loom & Petal (`loom-store`)

A mobile-first ready-to-wear clothing storefront and owner operations app built with Next.js App Router, TypeScript, Tailwind CSS, and Supabase (PostgreSQL, Auth, Storage).

> **Demo Notice:** All products, pricing rules (PKR), accounts, and orders in this repository are fictional demo data. No real payments, live emails, or parcels are processed.

---

## 1. Prerequisites & Installed Versions

| Tool / Package | Version |
| --- | --- |
| Node.js | `v24.19.0` (LTS) |
| npm | `11.17.0` |
| Git | `2.54.0` |
| Next.js | `16.5.3` |
| React / React DOM | `19.3.1` |
| Tailwind CSS | `4.3.3` |
| TypeScript | `^5` |
| ESLint | `^10` (`eslint-config-next@16.5.3`) |
| `@supabase/supabase-js` | `^2.x` |
| `@supabase/ssr` | `^0.x` |
| `zod` | `^4.x` |
| Supabase CLI (devDependency) | `3.8.0` |
| Vitest | `^5.1.2` |
| Playwright | `^1.66.1` |

Optional for fully offline local stack: **Docker Desktop** (or Docker-compatible runtime) to run `npx supabase start`. Otherwise, connect `.env.local` to an isolated Supabase development project.

---

## 2. Reproducible Setup (From a Blank Checkout)

### Step 1 — Clone & install cleanly
```bash
git clone https://github.com/manahilamin587-create/clothingWeb.git loom-store
cd loom-store
npm ci
```

### Step 2 — Configure environment variables
Copy `.env.example` to `.env.local` (`.env.local` is gitignored — never commit real keys):
```bash
cp .env.example .env.local
```
Set:
- `NEXT_PUBLIC_SUPABASE_URL` — your local (`http://127.0.0.1:54321`) or isolated dev Supabase project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`) — publishable client key safe for browser with RLS
- `SUPABASE_SERVICE_ROLE_KEY` — **server-only** key for CLI seed & owner-grant scripts (never prefix with `NEXT_PUBLIC_`)

### Step 3 — Start database & apply migrations (in order)
**Option A — Local Docker Supabase stack:**
```bash
npx supabase start
npx supabase db reset
```
`supabase db reset` applies all 8 additive migrations in `supabase/migrations/` in chronological order and runs `supabase/seed.sql`:
1. `20261231000001_catalog_schema.sql` — `categories`, `products`, `variants`, `product_images`, `stock_moves`, constraints & indexes
2. `20261231000002_identity_staff_rls.sql` — `profiles`, `staff_members`, `cart_items`, `wishlist_items`, `private.is_staff()`, RLS & Storage policies
3. `20261231000003_storefront_rules_and_contact.sql` — `coupons` (`WELCOME10`), `shipping_rules` (Lahore/Karachi/Islamabad), `contact_messages`
4. `20261231000004_fix_coupons_anon_rls.sql` — split guest `anon` vs `authenticated` coupon read policy
5. `20261231000005_checkout_tables_rls.sql` — `orders`, `order_items`, `order_tracking_tokens`, `checkout_attempts`, `order_events`, `notification_outbox`, `local_mail_inbox`, `payment_attempts`, `payment_events`, `returns`, `return_items`, `refunds`, `audit_logs` + strict RLS
6. `20261231000006_checkout_transactions.sql` — 10 atomic `SECURITY DEFINER` PostgreSQL RPCs (`place_order_tx`, `process_payment_event_tx`, `release_expired_holds_tx`, `staff_transition_order_tx`, `cancel_order_tx`, `request_return_tx`, `staff_process_return_tx`, `process_outbox_batch_tx`, etc.)
7. `20261231000007_tighten_rpc_grants.sql` — revokes `anon` execute on authenticated/staff-only RPCs
8. `20261231000008_phase4_ops_settings.sql` — `store_settings` (editable home copy & emergency `checkout_paused`), staff `audit_logs` insert policy, and refund reconciliation RPCs

**Option B — Isolated Supabase dev project:**
Link your dev project (`npx supabase link --project-ref <ref>`) and push migrations (`npx supabase db push`), or apply the SQL files in `supabase/migrations/` in filename order.

### Step 4 — Generate local placeholder media & seed `Loom-Products.csv`
```bash
npm run media:placeholders
npm run seed
```
- `npm run media:placeholders` generates all 96 labeled local SVG placeholders (48 color keys × front/detail) plus `public/images/products/fallback.svg`.
- `npm run seed` validates every row of `Loom-Products.csv` before writing, creates 4 categories, 24 styles (23 published, 1 draft `rida-summer-pants`, 1 sold-out `zia-pleated-pants`), 144 SKUs, and 96 media records. Re-running `npm run seed` adds nothing and preserves edited stock.
- Only on a fresh demo database with `NEXT_PUBLIC_DEMO_MODE=true`, you may pass `npx tsx scripts/seed-catalog.ts --reset-demo-stock` to reset demo stock back to CSV defaults.
- To inspect or pipe transactional SQL without a service key, run `npm run seed:sql`.

### Step 5 — Grant the first owner account
1. Sign up a test owner account at `/auth/sign-up` and confirm its email.
2. Copy that account's verified UUID from Supabase Auth (`auth.users.id`) and run:
   ```bash
   npm run staff:grant-owner -- <verified-auth-user-uuid>
   ```
   (Or pass `--emit-sql` to generate the exact SQL statement.)
3. Sign in at `/auth/sign-in` and open `/admin`. Regular customer accounts are denied access by default at both the server guard and database RLS.

### Step 6 — Run the storefront locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) and visit `/shop` to verify the live read-only catalog query renders all **23 published styles**.

---

## 3. Verification Commands

| Check | Command | What It Verifies |
| --- | --- | --- |
| Full Release Gate | `npm run release:check` | Runs `lint`, `typecheck`, `test`, and `build` in sequence |
| Lint | `npm run lint` | ESLint (`core-web-vitals` + TypeScript) |
| Typecheck | `npm run typecheck` | `next typegen && tsc --noEmit` |
| Unit / Pricing / Ops Tests | `npm test` | Vitest suite (`tests/`, 18 tests across 5 files) |
| Browser E2E Tests | `npm run test:e2e` | Playwright (`360 px` mobile + `1440 px` desktop: storefront, checkout, SEO/JSON-LD, keyboard accessibility, `/api/health`, guards) |
| Production Build | `npm run build` | Next.js production bundle (42 routes) |
| Backup & Restore Drill | `npm run backup:demo && npm run verify:backup` | Exports catalog/rules + separate media backup and verifies isolated restore counts |
| Health Check | `GET /api/health` | Live DB connectivity, demo mode flags, and checkout pause state |

> First-time Playwright browser setup: `npx playwright install chromium`.

---

## 4. Key Routes & Documentation

### Public Storefront & Customer Routes
- `/`, `/shop`, `/collections/[slug]`, `/products/[slug]` (with JSON-LD `Product` + `Offer` & canonical links)
- `/cart`, `/wishlist`, `/checkout` (guest-first COD & simulated online payment), `/track/[token]` (private digest-only tracking)
- `/account`, `/account/orders` (signed-in order history, pre-dispatch cancellation, 7-day returns)
- `/help`, `/shipping`, `/returns`, `/about`, `/contact`, `/sitemap.xml`, `/robots.txt`, `/api/health`

### Staff & Owner Console (`/admin`, role-protected)
- `/admin` — Store health dashboard (date filters, Real vs. Demo ledger separation, Open COD, Confirmed Collections, Refunds, Net Collected)
- `/admin/orders` & `/admin/orders/[id]` — Order queue, pack/ship/deliver, COD collection, cancellations, return inspection, refund reconciliation, outbox sweep
- `/admin/products` — Create, edit, preview, publish, archive styles, edit variant PKR prices & image ordering
- `/admin/inventory` — SKU stock ledger, Low-Stock (1–2) & Sold-Out (0) lists, audited manual adjustments, preview-only CSV import validator
- `/admin/settings` — Delivery rules, coupons (PKT display / UTC storage), home copy, emergency checkout pause, operational audit log

### Handover & Evidence Docs
- `Loom-Taskbook.md` — Source-of-truth task checklist (Tasks 1.1–4.12 all completed)
- `Loom-Products.csv` — Unmodified seed catalog (24 styles, 144 SKUs)
- `PROGRESS.md` — Per-task execution and verification log (1.1–4.12)
- `docs/brief.md` & `docs/design-spec.md` — Store brief, `390 px` & `1440 px` design tokens & wireframes
- `docs/owner-guide.md` — Owner daily handbook, ongoing costs breakdown, client launch checklist & portfolio case study
- `docs/recovery-runbook.md` — Backup/restore drill, emergency checkout pause & rollback limits
- `docs/phase-1-permission-evidence.md`, `docs/phase-3-acceptance-evidence.md`, `docs/phase-4-release-evidence.md` — Verified RLS, transactional (`T01`–`T05`), release (`T06`–`T10`), and mobile speed lab reports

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
`supabase db reset` applies migrations in `supabase/migrations/` in chronological order and runs `supabase/seed.sql`:
1. `supabase/migrations/20261231000001_catalog_schema.sql` — `categories`, `products`, `variants`, `product_images`, `stock_moves`, constraints & indexes
2. `supabase/migrations/20261231000002_identity_staff_rls.sql` — `profiles`, `staff_members`, `cart_items`, `wishlist_items`, `private.is_staff()`, RLS policies, and `product-media` Storage bucket policies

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
| Lint | `npm run lint` | ESLint (`core-web-vitals` + TypeScript) |
| Typecheck | `npm run typecheck` | `next typegen && tsc --noEmit` |
| Unit / CSV / Media Tests | `npm test` | Vitest suite (`tests/`) |
| Browser E2E Tests | `npm run test:e2e` | Playwright (`360 px` mobile + `1440 px` desktop, menu focus, `/shop` 23 published styles, route guards) |
| Production Build | `npm run build` | Next.js production bundle & static/PPR checks |

> First-time Playwright browser setup: `npx playwright install chromium`.

---

## 4. Key Repository Files

- `Loom-Taskbook.md` — Source-of-truth task checklist and reference specification
- `Loom-Products.csv` — Unmodified seed catalog (24 styles, 144 SKUs)
- `PROGRESS.md` — Per-task execution and verification log
- `docs/brief.md` — One-page store brief (roles, pricing, paths, open issues)
- `docs/design-spec.md` & `docs/wireframes-phone-path.svg` — `390 px` & `1440 px` design specification
- `docs/phase-1-permission-evidence.md` — Anonymized 4-session RLS & Storage permission verification output

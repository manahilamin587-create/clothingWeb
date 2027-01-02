# Loom & Petal — Vercel Deployment Guide & Checklist

> **Status:** Live public portfolio demo deployed at **https://loom-and-petal-tau.vercel.app** (`NEXT_PUBLIC_DEMO_MODE=true`, `NEXT_PUBLIC_PUBLIC_DEMO_STRICT=true`).

---

## 1. Prerequisites & Resource Isolation

- A dedicated **Supabase project** for the public portfolio demo (separate from any production store or unrelated projects).
- All `12` SQL migrations applied in chronological order (`supabase/migrations/20261231000001` through `20270101000012`, including the idempotent `pg_cron` worker sweep job).
- Seeded catalog (`npm run seed`): `4` categories, `24` styles (`23` published, `1` unpublished draft `rida-summer-pants`), and `144` SKU variants.
- A **Vercel account** linked to your GitHub repository (`https://github.com/manahilamin587-create/clothingWeb`).

---

## 2. Import Repository in Vercel

1. In the Vercel dashboard, select **Add New → Project** and import `manahilamin587-create/clothingWeb`.
2. **Framework Preset:** `Next.js` (auto-detected).
3. **Root Directory:** `.` (repository root).
4. **Node.js Version:** `22.x` (Project Settings → General → Node.js Version).
5. **Install Command:** `npm ci` (default `npm install` also works cleanly with `package-lock.json`).
6. **Build Command:** `npm run build` (default).
7. **Output Directory:** `.next` (default).

---

## 3. Required Vercel Environment Variables

Configure these in **Vercel Project Settings → Environment Variables** (never commit `.env.local` or real secrets to Git):

| Variable | Scope / Visibility | Required for Public Portfolio Demo | Example / Guidance |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public (Production + Preview) | Recommended | `https://your-project.vercel.app` (or custom domain) |
| `NEXT_PUBLIC_DEMO_MODE` | Public | **Yes** | `true` (enables demo disclosures, `noindex`, and payment simulator) |
| `NEXT_PUBLIC_PUBLIC_DEMO_STRICT` | Public | **Yes** (for public Fiverr showcase) | `true` (locks public sign-up, contact writes, reset-password, and admin mutations; enforces synthetic demo buyer identity) |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | **Yes** | `https://<demo-project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | **Yes** | Demo project publishable/anon key (browser-safe with RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only Secret** | **Yes** | Demo project service role key (required for `/api/payments/simulator`, `/api/payments/webhook`, `/api/cron/sweep`) |
| `TRACKING_TOKEN_SECRET` | **Server-only Secret** | **Yes** | Random 32+ byte hex secret (`openssl rand -hex 32`) |
| `CRON_SECRET` | **Server-only Secret** | **Yes** (if scheduling sweep) | Random 32+ byte hex secret (`openssl rand -hex 32`) |

---

## 4. Supabase Authentication URL Configuration

In your demo Supabase project (**Authentication → URL Configuration**):

1. Set **Site URL** to your deployed Vercel domain: `https://your-project.vercel.app`.
2. Add **Redirect URLs**:
   - `https://your-project.vercel.app/auth/callback`
   - `https://your-project.vercel.app/auth/update-password`
   - `https://*-<your-vercel-scope>.vercel.app/auth/callback` (if using Preview deployments)

---

## 5. Scheduled Background Sweeps (Automatic via Supabase `pg_cron`)

Migration `supabase/migrations/20270101000012_schedule_worker_sweep_cron.sql` automatically enables `pg_cron` and creates a single idempotent Postgres job (`loom_scheduled_worker_sweep`) that executes `SELECT public.scheduled_worker_sweep_tx();` every **5 minutes** (`*/5 * * * *`). It delivers pending local inbox receipts and releases expired 15-minute payment holds without requiring a paid Vercel Cron plan.

- **Default (Recommended — Already Configured by Migration 12):** Verify the job is active in Supabase with `SELECT jobname, schedule, active FROM cron.job WHERE jobname = 'loom_scheduled_worker_sweep';`.
- **Avoid Duplicate Schedules:** Because migration `20270101000012` schedules `loom_scheduled_worker_sweep` automatically, do **not** configure an additional Vercel Cron or external HTTP cron targeting `/api/cron/sweep` unless you first unschedule the `pg_cron` job (`SELECT cron.unschedule('loom_scheduled_worker_sweep');`).
- **Manual / Alternative HTTP Endpoint:** `GET` and `POST /api/cron/sweep` (authenticated with `Authorization: Bearer <CRON_SECRET>`) execute the same `scheduled_worker_sweep_tx()` function on demand when `SUPABASE_SERVICE_ROLE_KEY` is configured.

---

## 6. Post-Deployment Verification Checklist

- [ ] `GET https://your-project.vercel.app/api/health` returns HTTP `200` with `status: "ok"`, `db: "connected"`, `publishedProducts: 23`, and `publicDemoStrict: true`.
- [ ] Homepage, `/shop`, `/collections/*`, and `/products/noor-cotton-kurta` load all WebP images with zero console errors or 404s.
- [ ] `/robots.txt` disallows indexing and HTML pages carry `<meta name="robots" content="noindex, nofollow">` while `NEXT_PUBLIC_DEMO_MODE=true`.
- [ ] `/products/rida-summer-pants` returns HTTP `404` and is excluded from `/sitemap.xml`.
- [ ] Colour filtering (`/shop?color=Sand`), colour switching on PDP, Mini Bag variant deep-links, coupon `WELCOME10`, and guest COD test checkout work end-to-end on mobile and desktop.
- [ ] Public sign-up, contact writes, and unauthenticated `/api/admin/*` requests are properly blocked when `NEXT_PUBLIC_PUBLIC_DEMO_STRICT=true`.
- [ ] Admin console (`/admin`) redirects unauthenticated visitors to `/auth/sign-in` and works for granted staff accounts.

---

## 7. Troubleshooting & Rollback

- **Images fail or return 400 from `/_next/image`:** Verify `public/images/products/*.webp` and `public/images/campaign/*.webp` exist in the deployed commit and `next.config.ts` includes `images.qualities: [75, 85, 90, 95]`.
- **Checkout returns `428` (session cookie missing):** Confirm HTTPS is active (Vercel serves HTTPS by default) and browser third-party/cookie blockers are not blocking same-origin cookies.
- **Payment simulator or `/api/cron/sweep` returns `503`:** Verify `SUPABASE_SERVICE_ROLE_KEY` and `TRACKING_TOKEN_SECRET` / `CRON_SECRET` are set in Vercel Environment Variables and redeploy.
- **Instant Rollback:** In Vercel **Deployments**, open the previous verified deployment and click **Instant Rollback** (code/build rollback takes seconds; never drop or reset the Supabase database during a code rollback).

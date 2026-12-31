# Loom & Petal — Hosted Demo Deployment Checklist

> **Status:** Pending owner deployment authorization. No hosted deployment has been created or published yet.

## 1. Resource Ownership & Isolation
- [ ] Dedicated preview Supabase project (separate from any real production store or unrelated projects).
- [ ] Dedicated Vercel / Next.js preview project owned by the portfolio owner.
- [ ] Spending caps / free-tier alerts configured on both host and database.

## 2. Host Environment Variables (Set in Host Dashboard Only — Never Commit)

| Variable | Visibility | Value for Public Demo |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public | `https://<preview-domain>` |
| `NEXT_PUBLIC_DEMO_MODE` | Public | `true` |
| `NEXT_PUBLIC_PUBLIC_DEMO_STRICT` | Public | `true` |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Dedicated demo Supabase URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Demo project publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only Secret** | Demo project service role key (for webhooks, simulator & cron sweep) |
| `TRACKING_TOKEN_SECRET` | **Server-only Secret** | Random 32+ byte secret (`openssl rand -hex 32`) |
| `CRON_SECRET` | **Server-only Secret** | Random 32+ byte secret (`openssl rand -hex 32`) |

## 3. Database Migrations & Scheduled Worker
- [ ] Apply migrations `20261231000001` through `20261231000011` in chronological order.
- [ ] Seed catalog (`npm run seed`) and verify `24` styles (`23` published, `1` draft) and `144` SKUs.
- [ ] Schedule an authenticated every-minute sweep calling `POST https://<preview-domain>/api/cron/sweep` with header `Authorization: Bearer <CRON_SECRET>` (or configure `pg_cron` to call `public.scheduled_worker_sweep_tx()`).
- [ ] Confirm `public.worker_runs` logs `status = 'ok'` within 2 minutes of deployment.

## 4. Post-Deploy Verification (Fresh Mobile Browser)
- [ ] Confirm HTTPS padlock and `GET https://<preview-domain>/api/health` returns HTTP `200` (`status: ok`, `publicDemoStrict: true`).
- [ ] Verify `/robots.txt` disallows indexing and demo pages carry `<meta name="robots" content="noindex">`.
- [ ] Verify `/auth/sign-up`, `/auth/reset-password`, `POST /api/contact`, and `/api/admin/*` writes are disabled on the public preview.
- [ ] Refresh a product deep link (`/products/noor-cotton-kurta`), test empty search results, and place a sample guest COD order with the fixed synthetic identity.
- [ ] Confirm a second unrelated browser sees updated stock and cannot access the first visitor's order.
- [ ] Test emergency checkout pause via private staging (`checkout_paused = true` -> HTTP `503`) and restore.
- [ ] Record the deployed Git SHA, date, health response, and verified URL before sharing the preview link publicly.

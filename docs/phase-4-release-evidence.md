# Phase 4 Release, Operations & Quality Evidence (Tasks 4.1–4.12 & T06–T10)

Verified against production Next.js `16.5.3` build (`npm run build` + `npm run start`) and isolated Supabase dev project `loom-store-dev` (`ap-south-1`, migrations `000001`–`000008`).

## 1. Automated Gate Results

| Check | Command | Result |
| --- | --- | --- |
| ESLint | `npm run lint` | PASS (0 errors, 0 warnings) |
| TypeScript | `npm run typecheck` | PASS (`next typegen && tsc --noEmit`) |
| Unit Tests | `npm test` | PASS (5 files, 18/18 tests) |
| Production Build | `npm run build` | PASS (42 routes compiled cleanly) |
| Dependency Security | `npm audit --omit=dev` | PASS (`0 vulnerabilities`) |
| Bundle Secret Scan | `.next/static/` scan | PASS (`0` forbidden secrets) |
| Backup & Restore Drill | `npm run backup:demo && npm run verify:backup` | PASS (`23` products, `138` variants, `92` images, `97` media files, `0` missing) |
| Playwright E2E (`mobile-360` & `desktop-1440`) | `npm run test:e2e` | PASS (21 passed, 1 desktop-skipped mobile menu test) |

## 2. Owner Operations & Release Scenarios (`T06`–`T10`)

- **Task 4.1 — `/admin/products`:** Owner created draft style (`404` on storefront), published it (`200` live), confirmed hard `DELETE` is refused (`409`) to preserve historical orders, and archived it (`404` on storefront). Customer `POST /api/admin/products` was rejected with HTTP `403`.
- **Task 4.2 — `/admin/inventory`:** Fresh seed displayed **24** published low-stock variants (`stock in 1, 2`) and **17** sold-out variants (`stock = 0`). Preview-only CSV check flagged duplicate SKUs and negative stock (`errorCount: 2`, `wroteToDatabase: false`) with zero DB writes. Audited manual adjustment (`+1` then `-1`) logged reason and actor cleanly. Customer preview request denied (`403`).
- **Task 4.3 — `/admin/settings`:** Owner expired `WELCOME10` after quote -> `POST /api/orders` returned HTTP `409` (`COUPON_INVALID`), leaving historical orders untouched; restored `WELCOME10` afterward. PKT (`UTC+5`) <-> UTC conversions verified in unit tests. Customer edit denied (`403`).
- **Task 4.4 & T07 — `/admin` Store Health & Net Collected:** Delivered-but-uncollected COD order added `PKR 0` to Confirmed Collections. Confirming COD collection (`+PKR 6,010`) and reconciling a partial test refund (`-PKR 1,000`) moved **Net Collected** by exactly `+PKR 5,010`. Real reporting ledger (`scope=real`) remained visibly isolated at `PKR 0`.
- **Task 4.5 & T06 — Accessibility & Multi-Viewport:** Zero horizontal overflow verified across `360 px`, `390 px`, `768 px`, and `1440 px`. Keyboard-only guest checkout triggered accessible `role="alert"` + `aria-invalid="true"` errors, activated sample demo details, and reached the Review screen cleanly.
- **Task 4.6 — Product Discovery & SEO:** `/sitemap.xml` includes published styles (`/products/noor-cotton-kurta`) and excludes drafts (`rida-summer-pants`) and private routes (`/admin`, `/account`). `/robots.txt` blocks demo indexing (`Disallow: /`) and demo pages include `<meta name="robots" content="noindex">`. PDP renders canonical URL, OpenGraph image, and accurate `Product` + `Offer` JSON-LD (`PKR`, `3200`, `InStock`).
- **Task 4.8 & 4.9 — Security & Safe Public Demo:** HTTP security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`) active; cross-origin `POST /api/orders` rejected `403`; sliding-window rate limiting active; `NEXT_PUBLIC_PUBLIC_DEMO_STRICT=true` disables `/auth/sign-up` and blocks non-synthetic emails at `POST /api/orders`; checkout provides one-click fixed synthetic demo details.
- **Task 4.10 & 4.11 — Health, CI & Recovery:** `GET /api/health` returns HTTP `200` (`status: ok`, `db: connected`); emergency checkout pause returns HTTP `503` (`CHECKOUT_PAUSED`); `.github/workflows/ci.yml` automates lint, typecheck, unit tests, and build; backup & isolated restore drill passed (`docs/recovery-runbook.md`).

## 3. Mobile Speed Lab Measurements (Task 4.7 — 3 Runs Each, 390×844 Mobile Viewport)

Target Core Web Vitals thresholds (p75 field goal): LCP <= 2,500 ms, INP <= 200 ms, CLS <= 0.10.

| Page | Run 1 LCP / CLS | Run 2 LCP / CLS | Run 3 LCP / CLS | Median LCP | Median CLS | Median TTFB | Client JS Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Home (`/`) | 444 ms / 0 | 416 ms / 0 | 428 ms / 0 | **428 ms** | **0.000** | 189 ms | 220 KB |
| Category (`/collections/kurtas`) | 692 ms / 0 | 1,760 ms / 0 | 1,188 ms / 0 | **1,188 ms** | **0.000** | 14 ms | 223 KB |
| Product (`/products/noor-cotton-kurta`) | 880 ms / 0 | 1,696 ms / 0 | 2,024 ms / 0 | **1,696 ms** | **0.000** | 1,352 ms | 225 KB |

**Speed optimization log:**
- Reserved `aspect-[4/5]` containers on all product cards, hero look, and PDP galleries -> **CLS = 0.000** across all 9 runs.
- Lightweight local vector SVGs + `priority` loading on hero/primary PDP image and lazy loading below the fold.
- Kept cart/wishlist/pricing private and server-authoritative with zero third-party ad/analytics scripts.

## 4. Known Boundaries (Honest Disclosure)

- Online checkout uses an isolated server-side simulator (`online_sim`) — no live payment gateway credentials are connected.
- Transactional email delivers to local `public.local_mail_inbox` — no external SMTP or customer mail is sent.
- Lab speed numbers above are local production-build measurements against remote `ap-south-1` Supabase; real-user field Core Web Vitals require production traffic after a live deployment.

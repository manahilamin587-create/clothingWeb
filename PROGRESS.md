# Loom & Petal — Build Progress Log

States: `TODO`, `DOING`, `BLOCKED`, `PASS`.

| ID | State | Changed Files | Commands | Result | Evidence | Next Step |
| --- | --- | --- | --- | --- | --- | --- |
| 1.1 | PASS | `Loom-Products.csv`, `Loom-Taskbook.md`, `docs/brief.md`, `PROGRESS.md` | Verified CSV (24 styles / 144 SKUs) and reviewed `docs/brief.md` against Phase 1.1 checklist | PASS — Roles, pricing rules, happy/sold-out/cancellation paths, and owned open issues documented | `docs/brief.md` | 1.2 |
| 1.2 | PASS | `package.json`, `package-lock.json`, `.gitignore`, `.env.example`, `README.md`, `vitest.config.ts`, `playwright.config.ts`, `eslint.config.mjs`, `tests/smoke.test.ts`, `e2e/smoke.spec.ts`, copied `Loom-Taskbook.md`, `Loom-Products.csv`, `docs/brief.md`, `PROGRESS.md` | `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` | PASS — Clean `npm ci` (0 vulnerabilities), lint, typecheck, Vitest smoke test (1/1), and Next.js 16.5.3 build passed | `tests/smoke.test.ts`, `README.md` | 1.3 |
| 1.3 | PASS | `docs/design-spec.md`, `docs/wireframes-phone-path.svg` | Reviewed 390 px and 1440 px wireframes and WCAG AA contrast tokens across all 6 screens | PASS — Complete 390 px phone path and 1440 px layouts documented in warm ivory, ink, and plum with serif display + sans body + focus rules | `docs/design-spec.md`, `docs/wireframes-phone-path.svg` | 1.4 |
| 1.4 | PASS | `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/shop/page.tsx`, `src/components/site-header.tsx`, `src/components/site-footer.tsx`, `e2e/smoke.spec.ts`, `playwright.config.ts` | `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` | PASS — Header, 360px drawer (Escape closes + returns focus), search entry, bag count, main/footer, Home collection story, Shop now link, and `/shop` honest empty state verified with 0 horizontal scroll | Playwright 3/3 passed (`mobile-360` + `desktop-1440`) | 1.5 |
| 1.5 | BLOCKED | — | Checked `docker --version` and Docker Desktop path | BLOCKED — Docker / Docker-compatible runtime is not installed locally (required for `supabase start` local PostgreSQL/Auth/Storage/Inbucket) | Local runtime check (`docker` not found) | Install Docker Desktop (or confirm hosted Supabase dev project) |
| 1.6 | TODO | — | — | — | — | 1.7 |
| 1.7 | TODO | — | — | — | — | 1.8 |
| 1.8 | TODO | — | — | — | — | 1.9 |
| 1.9 | TODO | — | — | — | — | 1.10 |
| 1.10 | TODO | — | — | — | — | 1.11 |
| 1.11 | TODO | — | — | — | — | 1.12 |
| 1.12 | TODO | — | — | — | — | 2.1 |

# Loom & Petal (`loom-store`)

A mobile-first ready-to-wear clothing storefront and owner operations app built with Next.js App Router, TypeScript, Tailwind CSS, and Supabase (PostgreSQL, Auth, Storage).

> **Demo Notice:** All products, pricing rules (PKR), and orders in this project are fictional demo data for portfolio and verification purposes. No real payments or parcels are processed.

## Installed Versions

| Tool / Package | Version |
| --- | --- |
| Node.js | `v24.19.0` |
| npm | `11.17.0` |
| Git | `2.54.0` |
| Next.js | `16.5.3` |
| React / React DOM | `19.3.1` |
| Tailwind CSS | `4.3.3` |
| TypeScript | `^5` |
| ESLint | `^10` (`eslint-config-next@16.5.3`) |
| Vitest | `^5.1.2` |
| Playwright | `^1.66.1` |

## Quick Start

1. Copy environment variables:
   ```bash
   cp .env.example .env.local
   ```
2. Install dependencies cleanly from the lockfile:
   ```bash
   npm ci
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Verification Commands

| Script | Command | Purpose |
| --- | --- | --- |
| Lint | `npm run lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| Typecheck | `npm run typecheck` | `next typegen && tsc --noEmit` |
| Unit / Smoke Tests | `npm test` | Vitest suite (`tests/`) |
| End-to-End Tests | `npm run test:e2e` | Playwright browser checks (`e2e/`) |
| Production Build | `npm run build` | Next.js production bundle check |

## Project Files

- `Loom-Taskbook.md` — Source-of-truth task checklist and reference spec
- `Loom-Products.csv` — Unmodified seed catalog (24 styles, 144 SKUs)
- `PROGRESS.md` — Per-task execution and verification log
- `docs/brief.md` — One-page store brief (roles, pricing, paths, open issues)

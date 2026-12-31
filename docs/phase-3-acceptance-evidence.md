# Phase 3 Acceptance Evidence — Checkout, Payments & Order Lifecycle (Tasks 3.1–3.12)

Verified against production Next.js `16.5.3` build (`npm run build` + `npm run start`) connected to isolated Supabase dev project `loom-store-dev` (`ap-south-1`, migrations `20261231000001`–`20261231000007`).

## 1. Automated Verification Summary

| Suite | Command | Result |
| --- | --- | --- |
| ESLint | `npm run lint` | PASS (0 errors, 0 warnings) |
| TypeScript | `npm run typecheck` | PASS (`next typegen && tsc --noEmit`) |
| Unit Tests | `npm test` | PASS (4 files, 13/13 tests) |
| Production Build | `npm run build` | PASS (32 routes compiled cleanly) |
| Playwright E2E (`mobile-360` & `desktop-1440`) | `npm run test:e2e` | PASS (17 passed, 1 desktop-skipped mobile menu test) |
| Live Transactional Acceptance (`T01`–`T05`) | `verify-phase3-t01-t05.mjs` + SQL snapshot/expiry checks | PASS (All 5 transactional suites passed) |

## 2. Transaction & Concurrency Proof (`T01`–`T05`)

- **T01 — Guest COD Checkout & Reload Persistence (Tasks 3.1–3.6):**
  - Guest added `2 × LP01-IND-M` (Noor Cotton Kurta, Indigo, M) at PKR 3,200 each and applied `WELCOME10` in Lahore.
  - Server quote & committed order: Subtotal `PKR 6,400`, Discount `PKR 640` (10% half-up), Delivery `PKR 250` (< PKR 7,000), Total `PKR 6,010` due on delivery (`COD · unpaid`, `placed`).
  - Variant `LP01-IND-M` stock dropped atomically `5 → 3`.
  - Guest redirected to `/track/[token]?confirmed=1`, which persisted across reload, hid street address & full email, set `noindex` + `referrer: no-referrer`, and stored only the SHA-256 token digest in `order_tracking_tokens`.
  - Exactly 1 confirmation receipt delivered into `local_mail_inbox`.

- **T02 — Validation, Pricing Boundaries & Stale Quote Protection (Tasks 3.1–3.4):**
  - Unsupported city (`Multan` / `Quetta`): rejected with HTTP `422` before order creation; UI preserved all safe entered inputs.
  - Stale quote (`expectedTotalPkr: 6500` vs server `7000`): rejected with HTTP `409` (`STALE_QUOTE`), zero order created, bag preserved.
  - Invalid/expired promo code (`EXPIRED99`): rejected with HTTP `409` (`COUPON_INVALID`), zero order created.
  - Free-shipping boundary (`2 × LP04-OLI-M` = `PKR 7,000`): committed with `deliveryFeePkr: 0` and `totalPkr: 7000`.

- **T03 — Concurrent Last-Item Race & All-or-Nothing Mixed Basket (Task 3.4):**
  - Two independent guest contexts fired `POST /api/orders` concurrently via `Promise.all` for `1 × LP01-SAN-L` (initial stock `1`).
  - Result: sorted HTTP statuses `[201, 409]` — exactly 1 order committed, 1 rejected (`INSUFFICIENT_STOCK`), final stock = `0` (never negative).
  - Mixed order containing 1 in-stock item (`LP04-OLI-M`) + 1 sold-out item (`LP01-SAN-L`): rejected with HTTP `409` and `LP04-OLI-M` stock remained untouched (atomic transaction rollback).

- **T04 — Idempotency, Simulated Payment Adapter & Webhook Verification (Tasks 3.4, 3.7, 3.8):**
  - Replaying identical `attemptKey` + identical payload in the same guest session returned HTTP `200` (`replayed: true`), identical `orderNumber`, and deducted stock only once.
  - Replaying the same `attemptKey` with a modified payload returned HTTP `409` (`ATTEMPT_CONFLICT`).
  - Visiting `/pay/simulator/[providerRef]` left the order `payment_status = pending` until a verified server-signed event arrived.
  - Unsigned webhook and wrong-merchant (`wrong-merchant-id`) webhook both returned HTTP `403` without mutating order or stock state.
  - Signed webhook with mismatched amount (`100` vs `3750`) marked the order `review_required` (`processedStatus: held_amount_mismatch`) without altering stock.
  - Verified `succeeded` event marked the order `paid` without deducting stock a second time; duplicate `succeeded` event returned `already_paid`.
  - Verified `declined` event cancelled the order and restored stock ONCE; repeated `declined` event restored 0 extra units; subsequent late `succeeded` event moved payment state to `review_required` (`late_payment_review_required`) rather than silently overselling.

- **T05 — Outbox Worker, Fulfillment Guardrails, Snapshot Immutability, Privacy, Cancellations & Returns (Tasks 3.5, 3.6, 3.9–3.12):**
  - **Outbox resilience:** Order placed with `skipOutboxKick: true` committed cleanly with a `pending` outbox job; staff sweep (`POST /api/admin/outbox/run`) delivered the confirmation once to `local_mail_inbox`.
  - **Snapshot immutability:** Editing live `variants.price_pkr` (`3200 → 3900`) left historical `order_items.unit_price_pkr` unchanged at `3200` (live price restored to `3200`).
  - **Privacy & token expiry:** Customer B saw zero of Customer A's orders on `/account/orders` and received HTTP `403` on cancel/return APIs. Expiring a guest tracking token caused `lookup_guest_order_by_token` to return `null` and `/track/[token]` to display the privacy-safe invalid-link screen.
  - **Fulfillment guardrails:** Packing & attempting to ship an unpaid `online_sim` order returned HTTP `409` (`UNPAID_ONLINE_CANNOT_SHIP`). Packing & shipping an unpaid `COD` order with courier (`TCS Express`) + tracking reference (`TCS-LHR-30001`) succeeded (`200`), queued & delivered a dispatch receipt, and appeared on the buyer's tracking view.
  - **Returns:** On a delivered 2-unit order, Customer A requested return of 1 unit; Owner inspected it as `resellable` -> stock restored `+1` (`5 → 6`). Customer A requested the remaining 1 unit (enforced max remaining `1`); Owner inspected it as `damaged` -> stock remained off sale (`6 → 6`).
  - **Cancel idempotency:** Cancelling a placed order twice returned `200` and restored stock exactly once.

## 3. Payment Boundary Statement

All online payment tests in Phase 3 used the isolated local server-side simulator (`online_sim`), clearly labeled in test mode and never collecting real card details. Real gateway claims require live provider sandbox approval, settlement currency verification, and provider-specific webhook verification.

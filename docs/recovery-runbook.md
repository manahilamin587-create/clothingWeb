# Loom & Petal — Backup, Recovery & Incident Runbook (Task 4.11)

## 1. Emergency Checkout Pause (Zero-Deploy Incident Control)

During a payment gateway outage, courier disruption, or pricing incident:
1. Open `/admin/settings` as an Owner/Staff user.
2. Check **Pause Checkout (Incident Maintenance Mode)**, enter a shopper-facing notice, and click **Save Storefront Settings**.
3. `POST /api/orders` immediately returns HTTP `503` (`CHECKOUT_PAUSED`) while keeping `/shop`, `/cart`, and existing tracking links online and preserving shoppers' bags.
4. Confirm status via `GET /api/health` (`"checkoutPaused": true`).
5. Uncheck the toggle when the incident is resolved.

## 2. Backup Procedure (Database & Media Kept Separately)

Run from `loom-store/`:
```bash
npm run backup:demo
```
This creates a timestamped directory under `backups/<ISO-TIMESTAMP>/` (gitignored):
- `catalog-and-rules.json`: Snapshot of `categories`, `products`, `variants`, `product_images`, `coupons`, `shipping_rules`, and `store_settings` with exact row counts.
- `media-products/` + `media-manifest.json`: Separate copy and manifest of all product media files in `public/images/products/`.

For full PostgreSQL dumps including private orders and auth tables on a client project, use Supabase automated daily backups / Point-in-Time Recovery (PITR) or `pg_dump` with server-only credentials into encrypted off-site storage.

## 3. Isolated Restore Verification Drill

Run from `loom-store/`:
```bash
npm run verify:backup
```
This copies the latest backup's media into an isolated temporary folder, verifies exact row counts (`categories`, `products`, `variants`, `product_images`), confirms 100% of `product_images` paths resolve in the media backup (`missingMedia: 0`), and cleans up the temporary folder.

### Last Verified Drill Result
- **Snapshot:** `2026-12-31T15-42-34-543Z`
- **Verified DB counts:** `4` categories, `23` published products, `138` published variants, `92` product images, `1` coupon, `3` shipping rules, `1` store settings row.
- **Verified Media:** `97` files (`96` product SVGs + `fallback.svg`), `0` missing media references.

## 4. Backward-Compatible Migrations & Rollback Limits

- **Forward-only additive migrations:** All 8 migrations (`20261231000001` through `20261231000008`) add tables, columns with defaults, indexes, or functions without dropping columns read by previous application builds. A previous build revision remains compatible with the latest schema.
- **Rollback limits:**
  - Application rollback: redeploy the previous known-good Git commit (`git checkout <sha>`) — safe while migrations are additive.
  - Database rollback: never run destructive `DROP TABLE` against production orders; restore to a fresh isolated Supabase project / PITR timestamp, verify counts, and cut over connection strings after pausing checkout.
  - External side effects: already-sent emails or settled external payment captures cannot be rolled back by DB restores and must be reconciled via refunds/audit logs.

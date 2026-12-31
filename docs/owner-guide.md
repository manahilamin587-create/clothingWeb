# Loom & Petal — Owner & Handover Guide

This guide covers daily store operations for an owner or staff member without needing a developer. All routes under `/admin` require a verified account listed in `public.staff_members`.

## 1. Daily Owner Workflows

### Add, Publish, or Archive a Style (`/admin/products`)
1. Sign in at `/auth/sign-in` with an Owner/Staff account and open `/admin/products`.
2. Click **+ Add New Style**, enter the style name, URL slug, category, fabric, description, initial SKU/color/size/price/stock, and validated image path/alt text (`/images/products/*.svg|png|jpg|webp`, max 2 MB, 300–4000 px).
3. Save as **Draft** to keep hidden from shoppers, or click **Publish** to make it live on `/shop`, `/collections/[slug]`, `/products/[slug]`, and `/sitemap.xml`.
4. Use **Edit Prices & Images** to adjust variant PKR pricing or reorder gallery images (`sort_position`). Historical order snapshots remain unchanged.
5. Click **Archive** to retire a style without deleting historical order records (hard deletion is refused with HTTP `409`).

### Manage Inventory & Preview CSV Imports (`/admin/inventory`)
1. Open `/admin/inventory` to view three tabs: **Low Stock (1–2 units)**, **Sold Out (0 units)**, and **All SKUs**.
2. To adjust stock manually, enter a non-zero delta (`+3` or `-1`) and a mandatory reason, then click **Apply**. Every move is logged in `stock_moves` with staff ID, timestamp, and reason.
3. To check a bulk stock file safely, paste CSV into **Preview-Only CSV Import Check** and run it — duplicates, negative stock, and invalid prices are flagged with **zero database writes**.

### Edit Delivery Fees, Promo Codes & Home Copy (`/admin/settings`)
1. Open `/admin/settings`.
2. **Promotions:** View and edit coupon dates in **Pakistan Standard Time (PKT, UTC+5)** — the app stores them in UTC and re-checks them live at checkout. Use **Expire Now** to end a code immediately without affecting past orders.
3. **Delivery Rules:** Update flat fees, free-shipping thresholds, delivery estimates, or toggle supported cities (Lahore, Karachi, Islamabad).
4. **Home Copy & Incident Pause:** Edit hero copy or activate **Pause Checkout (Incident Maintenance Mode)** to cleanly halt new orders (`HTTP 503`) while preserving shopper bags.

### Fulfill Orders, Record COD Collection & Process Returns (`/admin/orders`)
1. Filter orders by status, order number, or date at `/admin/orders`, and click **Inspect →**.
2. Click **Mark Packed**, then enter **Courier** and **Tracking Reference** to click **Ship Order & Notify Buyer**.
   - Unpaid Cash on Delivery orders can ship before payment.
   - Unpaid simulated online orders are blocked from shipping (`HTTP 409`).
3. Once delivered, click **Mark Delivered**, and once cash arrives from the courier, click **Confirm COD Payment Collected**.
4. For customer returns (7-day window), choose **Resellable (restore stock)** or **Damaged (keep off sale)** per item and click **Receive & Complete Inspection**.
5. To issue a partial or full test refund on a paid order, use **Test Refunds & Reconciliation**; reconciled refunds immediately subtract from **Net Collected** on `/admin`.

### Monitor Store Health (`/admin`)
- Switch between **Demo / Test Transactions** and **Real Live Reporting** so test activity never pollutes live accounting.
- **Net Collected** = Confirmed Collections (verified paid online + confirmed COD) minus Confirmed Reconciled Refunds. Delivered-but-uncollected COD orders stay in **Open COD** and contribute `PKR 0` until cash is confirmed.

## 2. Accounts & Ongoing Costs (Client Launch Estimate)

| Service | Purpose | Demo Setup | Production Client Ownership |
| --- | --- | --- | --- |
| GitHub | Source repository & CI | Public/private repo | Client-owned organization |
| Supabase | PostgreSQL, Auth, RLS, Storage | Free dev project (`ap-south-1`) | Client-owned Pro project (USD 25/mo + usage) |
| Hosting (Vercel / Cloud) | Next.js HTTPS storefront | Free preview tier | Client-owned commercial plan (USD 20/mo+) |
| Transactional Email (Resend / Postmark / SMTP) | Order confirmation & dispatch mail | Disabled — local `local_mail_inbox` capture | Client-owned verified domain & plan |
| Payment Gateway (e.g., Safepay) | Online PKR checkout | Isolated local `online_sim` simulator only | Merchant-approved live account & per-tx fees |
| Custom Domain & DNS | Storefront URL + SPF/DKIM | Local / preview URL | Client-owned domain registrar (USD 10–15/yr) |

## 3. Client Launch Checklist (Before Any Real Sale)

- [ ] Replace placeholder product photography with client-owned licensed photos.
- [ ] Approve final product catalog, PKR pricing, tax treatment, shipping zones, and return policy text.
- [ ] Set `NEXT_PUBLIC_DEMO_MODE=false` and `NEXT_PUBLIC_PUBLIC_DEMO_STRICT=false` on the live production host (keeping the preview demo on a separate DB).
- [ ] Connect a live merchant-approved payment gateway sandbox, verify webhook signatures, amounts, refunds, and settlements before enabling live online payments.
- [ ] Configure a verified sender domain for transactional email outbox delivery.
- [ ] Enable Supabase automated daily backups, leaked password protection, and alerting on `/api/health`.
- [ ] Run one controlled live order and refund test with the merchant's permission.

## 4. Portfolio Case Study & Demo Walkthrough (Independent Concept Project)

> **Case study summary:** I built **Loom & Petal**, an independent concept ready-to-wear clothing store for Lahore where shoppers browse by color and size, see real-time server PKR quotes (with flat PKR 250 shipping below PKR 7,000 and `WELCOME10`), and check out as guests via Cash on Delivery or an isolated test payment simulator. Owners manage styles, SKU stock, low-stock alerts, promotions, order dispatch, and resellable vs. damaged returns from a role-protected `/admin` console backed by PostgreSQL Row-Level Security. I tested concurrent buyers competing for the last remaining unit and verified that only one order commits while stock stays at zero.

- **Walkthrough Clip 1 (Find the product, ~12 s):** Mobile home -> search `Noor` -> filter Indigo M -> open gallery -> verify disabled Indigo S -> add 2 × Indigo M.
- **Walkthrough Clip 2 (Close the sale, ~15 s):** Apply `WELCOME10` -> confirm `PKR 6,010` -> fill sample demo details -> place guest COD order -> show private `/track/[token]` view (street address hidden).
- **Walkthrough Clip 3 (Run the shop, ~18 s):** Private `/admin/orders` -> inspect order -> confirm stock moved `5 → 3` -> pack & ship with sample tracking code -> finish on buyer tracking page showing dispatch.

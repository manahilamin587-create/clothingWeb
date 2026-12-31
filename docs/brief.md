# Loom & Petal — One-Page Store Brief

**Project:** Loom & Petal (Fictional Ready-to-Wear Label, Lahore)  
**Owner:** Manahil Amin  
**Release Scope:** Single storefront, English, integer PKR, domestic delivery (Lahore, Karachi, Islamabad), Cash on Delivery (COD) primary path + isolated test online payment simulator. No real payments, no real parcels, synthetic test data only.

---

## 1. User Roles & Permissions

| Role | Identity | Allowed Capabilities | Explicitly Denied |
| --- | --- | --- | --- |
| **Guest** | Unauthenticated visitor (optional protected guest checkout session) | Browse published catalog, search/filter, view product detail & size guide, manage local favorites & bag, get server quotes, complete guest COD/test checkout, view own order via random expiring revocable tracking token. | View draft/archived styles, access `/account` or `/admin`, read any other shopper's order, mutate prices/stock/orders directly. |
| **Customer** | Authenticated Supabase Auth user (`profiles.id = auth.users.id`) | All guest capabilities plus persistent DB cart & wishlist (merged once on sign-in), `/account` profile & `/account/orders` history, request pre-dispatch cancellation, request 7-day return on delivered items. | Access `/admin`, edit own role or `staff_members`, view another customer's orders/cart/wishlist, mutate catalog/stock directly. |
| **Owner / Staff** | Verified user listed in server-managed `staff_members` table | All customer capabilities plus `/admin` sales & store health dashboard, `/admin/products` (create/edit/publish/archive/media), `/admin/inventory` (SKU stock adjustments with audit reason, preview-only CSV check), `/admin/orders` (pack, ship with courier/tracking, deliver, confirm COD collection, cancel & restore stock, process returns/refunds), `/admin/settings` (delivery rules, coupons, homepage copy). | Bypass database integrity rules (negative stock, double stock restoration, shipping unpaid online orders). |

---

## 2. Demo Pricing & Delivery Rules

All monetary values are stored and calculated on the server in **integer PKR** (demo prices include any tax). One shared server pricing function drives both `POST /api/quote` and `POST /api/orders`.

- **Subtotal:** $\sum (\text{unit\_price\_pkr} \times \text{qty})$ across validated published variants.
- **Promo Code (`WELCOME10`):** 10% off subtotal, rounded **once** to the nearest rupee (half up). Maximum one active code per order; no stacking. Invalid or expired codes return a clear reason and apply PKR 0 discount.
- **Discounted Merchandise Value:** $\text{subtotal} - \text{discount}$.
- **Delivery Fee:**
  - Supported demo cities: **Lahore**, **Karachi**, **Islamabad** (unsupported cities fail clearly before order creation).
  - **PKR 250** if discounted merchandise value is strictly below **PKR 7,000**.
  - **PKR 0 (Free)** if discounted merchandise value is **PKR 7,000 or more**.
- **Reference Calculation (T01):** 2 × `LP01-IND-M` (PKR 3,200) = Subtotal **PKR 6,400** → `WELCOME10` discount **PKR 640** → Discounted value **PKR 5,760** (< 7,000) → Delivery **PKR 250** → Total due on delivery **PKR 6,010**.

---

## 3. Core Storefront & Order Paths

### A. Happy Path (Guest COD Purchase → Fulfillment)
1. **User:** Guest shopper on a 390 px mobile browser.
2. **Action:** Searches `noor`, opens Noor Cotton Kurta, selects `Indigo` + size `M` (`LP01-IND-M`, stock 5), sets quantity `2`, adds to bag, enters `WELCOME10`, fills Lahore delivery details, reviews PKR 6,010 total, and submits COD order with a unique checkout attempt key.
3. **Expected Result:** Server validates and locks variant row in one DB transaction, creates 1 order (`placed` / `unpaid`), 1 order item snapshot, 1 stock move (`-2`, leaving stock `3`), 1 outbox receipt job, and returns HTTP `201` with order reference and expiring guest tracking link. Reloading or double-tapping with the same attempt key returns HTTP `200` with the same order and no extra stock deduction.
4. **Owner Follow-up:** Owner opens `/admin/orders`, packs order (`placed` → `packed`), enters courier + tracking (`packed` → `shipped`), marks delivered (`delivered`), and confirms PKR 6,010 COD collection (`paid`). Buyer sees updated dispatch status on their tracking link.

### B. Sold-Out & Concurrent Stock Path
1. **User:** Two concurrent shoppers (or one shopper viewing an unavailable size).
2. **Action:**
   - On `/products/noor-cotton-kurta`, `Indigo S` (`LP01-IND-S`, stock 0) is visibly disabled and cannot be added to bag; `Zia Pleated Pants` (`LP24`, all variants stock 0) is labeled Sold Out.
   - Two buyers simultaneously submit quantity `1` for `LP01-SAN-L` (stock `1`).
   - A buyer submits a mixed bag containing one in-stock SKU and one unavailable/changed-price SKU.
3. **Expected Result:** Row locking (`FOR UPDATE` in stable variant ID order) ensures exactly **one** concurrent buyer succeeds (HTTP `201`, stock becomes `0`) and the second receives HTTP `409` with a clear conflict message and preserved bag. For the mixed bag, the entire transaction rolls back so **neither** SKU is deducted; the shopper is shown the updated cart/review screen.

### C. Cancellation & Stock Restoration Path
1. **User:** Verified customer (before dispatch) or Owner/Staff on a `placed` or `packed` order.
2. **Action:** Requests or executes cancellation for an order containing 2 × `LP01-IND-M`; submits a duplicate cancel request immediately afterward.
3. **Expected Result:** First valid cancellation transitions fulfillment to `cancelled`, creates one compensating `stock_moves` entry (`+2`, restoring stock from `3` back to `5`), records an `order_events` audit entry, queues one cancellation notification, and (if already paid online) opens a pending refund record for reconciliation. The duplicate cancel request is idempotent and does **not** restore stock a second time. Shipped/delivered orders cannot be cancelled and must follow the 7-day return flow.

---

## 4. Known Demo Boundaries & Pre-Launch Items

| ID | Item | Owner | Target |
| --- | --- | --- | --- |
| OI-01 | Optional local Docker runtime if running Supabase CLI offline instead of a hosted dev project. | Manahil Amin | Optional local setup |
| OI-02 | Replace generated placeholder garment visuals with owned or licensed photography before commercial or final gallery publishing. | Manahil Amin | Pre-launch media |
| OI-03 | Integrate a merchant-approved payment gateway sandbox and live webhook verification before accepting real online payments. | Manahil Amin | Pre-launch payments |
| OI-04 | Provision a hosted preview deployment (e.g., Vercel + dedicated demo Supabase project) with scheduled test-data cleanup. | Manahil Amin | Public preview |

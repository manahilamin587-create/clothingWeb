# Loom & Petal — Mobile & Desktop Layout Design Specification (Task 1.3)

Visual reference board: [wireframes-phone-path.svg](./wireframes-phone-path.svg)

---

## 1. Visual Identity & Accessible Color Tokens

Palette inspired by the Loom & Petal task book cover (warm ivory linen paper, deep plum dye, and crisp charcoal ink). All foreground/background pairs meet or exceed **WCAG 2.2 AA** contrast ratios (≥ 4.5:1 normal text, ≥ 3:1 large text & UI controls).

| Token | Hex | Usage | Contrast Check |
| --- | --- | --- | --- |
| `--bg-ivory` | `#FAF6F0` | Primary page canvas (warm ivory) | Base surface |
| `--bg-cream` | `#F2EAE1` | Secondary panels, cards, summary boxes | Base alt |
| `--bg-blush` | `#EBD7CE` | Callout banners, demo notice, subtle accent | vs Ink: 12.1:1 |
| `--ink-primary` | `#1E191B` | Primary headings & body copy | vs Ivory: 16.0:1 |
| `--ink-muted` | `#5A4F53` | Captions, metadata, helper text | vs Ivory: 7.4:1 |
| `--plum-primary` | `#4A1D33` | Primary CTA buttons, brand header accents, focus ring | White on Plum: 11.4:1 |
| `--plum-hover` | `#351324` | Primary button hover/active state | White on Hover: 14.3:1 |
| `--border-hairline` | `#DDD1C5` | Dividers, input borders, card frames | Subtle structure |
| `--status-available` | `#235D3F` | In-stock / paid badges | vs Ivory: 7.3:1 |
| `--status-alert` | `#9E3422` | Sold-out, validation errors, low stock | vs Ivory: 6.1:1 |

---

## 2. Typography & Spacing Scale

- **Display Serif:** `Cormorant Garamond` (weights 500, 600, 700, italic 400/500) — editorial titles, brand wordmark, hero headlines, section headers.
- **Body Sans:** `DM Sans` (weights 400, 500, 600) — navigation, product titles, PKR prices, size buttons, form inputs, admin tables.
- **Monospace:** `JetBrains Mono` (weight 400, 500) — SKUs (`LP01-IND-M`), order references, tracking codes.
- **Base Unit:** 4 px grid (`4, 8, 12, 16, 24, 32, 48, 64 px`).
- **Touch Targets:** Minimum `44 × 44 px` on all interactive buttons, links, size pills, color swatches, and menu controls on mobile.
- **Keyboard Focus:** `outline: 2px solid #4A1D33; outline-offset: 2px;` on `:focus-visible` across every link, button, input, and dialog trigger. Respect `@media (prefers-reduced-motion: reduce)`.
- **Zero Horizontal Scroll:** Strict `overflow-x: clip` protection and fluid grids verified at `360 px`, `390 px`, `768 px`, and `1440 px`.

---

## 3. Complete 390 px Phone & 1440 px Desktop Screen Specifications

### Screen 1: Home (`/`)
- **390 px Mobile:**
  - Slim demo banner (`Demo Store · Test Orders Only · Free Delivery PKR 7,000+`).
  - Sticky header (`56 px` height): Hamburger menu button (left, `44×44`), `LOOM & PETAL` serif wordmark (center), Search trigger & Bag link with count badge (right).
  - Editorial Hero card (`#4A1D33` plum block with warm ivory serif title + portrait fabric visual) with **primary CTA** `Shop now` (`full-width` plum/ivory button above the fold).
  - Four Category tiles in a `2 × 2` grid (`Kurtas`, `Sets`, `Shirts`, `Trousers`).
  - Featured / New Arrivals horizontal or 2-column grid (image, title, PKR price).
  - Short Delivery & Returns strip (Lahore / Karachi / Islamabad · PKR 250 or Free ≥ PKR 7,000 · 7-day demo returns).
  - Compact single-column footer with links (`/shop`, `/shipping`, `/returns`, `/about`, `/contact`, `/help`).
- **1440 px Desktop:**
  - Header expands to single row: Brand left, inline category navigation (`Shop All`, `Kurtas`, `Sets`, `Shirts`, `Trousers`) center, inline search input + Account + Bag right.
  - Split 12-column Hero (left editorial story + `Shop now` CTA, right tall 4:5 lookbook frame).
  - 4-column category row and 4-column featured grid (`max-width: 1280 px`, centered with `32 px` gutters).

### Screen 2: Collection Listing (`/shop` & `/collections/[slug]`)
- **390 px Mobile:**
  - Collection header with title + item count (`23 styles`).
  - Inline Search bar with clear button + single row of `Filters` drawer trigger & `Sort` select.
  - Active filter chips horizontally dismissible (`Indigo ×`, `Size M ×`, `Clear all`).
  - **2-column product grid** (`12 px` gap): 3:4 portrait image, style name, bold **PKR price**, color swatch dots, availability label (`Sold Out` badge on `LP24`, never showing `LP23` draft).
  - Pagination footer (`Page 1 of 2` — 12 styles on page 1, 11 on page 2).
- **1440 px Desktop:**
  - Left sticky filter sidebar (`260 px`: Category, Size, Color, Fabric, Stock toggle, Price range) + **4-column product grid** (`24 px` gap) with sort dropdown at top-right.

### Screen 3: Product Detail (`/products/[slug]`)
- **390 px Mobile:**
  - Breadcrumb (`Shop / Kurtas`).
  - Full-bleed 3:4 color-specific gallery with front/detail thumbnail strip and tap-to-zoom button.
  - Title (`Noor Cotton Kurta`), bold **PKR 3,200** price, and fabric tag (`100% Cotton`) immediately visible without deep scrolling.
  - **Color selector:** Swatches paired with explicit color text (`Color: Indigo` / `Sand`).
  - **Size selector:** Large `48×44 px` buttons (`S`, `M`, `L`) — unavailable `S` visually struck-through & disabled (`aria-disabled`), selected `M` highlighted in plum with stock note (`5 in stock · SKU LP01-IND-M`).
  - Accessible `Size Guide` modal trigger right beside size label.
  - Quantity stepper (`− 2 +`) + high-contrast full-width **`Add to bag`** primary button + Save/Favorite toggle.
  - Delivery & returns summary directly beneath CTA; collapsible accordion for Cut, Fabric & Care; Related styles grid at bottom.
- **1440 px Desktop:**
  - 2-column split: Left 7-column gallery (vertical thumbnails + main zoomable image), Right 5-column sticky buying panel so price, size, and `Add to bag` remain anchored.

### Screen 4: Shopping Bag (`/cart` & Mini-Bag Drawer)
- **390 px Mobile:**
  - Page heading (`Your Bag · 2 items`) + subtle stale-stock notice banner if any line changed.
  - Line item cards: thumbnail (`72×96 px`), title, explicit `Indigo / Size M`, SKU, unit price (`PKR 3,200`), inline quantity stepper, line total (`PKR 6,400`), and `Remove` (with an `Undo` toast).
  - Promo code input (`WELCOME10` + `Apply` button) + city estimator (`Lahore`).
  - Server-quoted Order Summary card: Subtotal (`PKR 6,400`), Discount (`− PKR 640`), Delivery (`PKR 250` with free-shipping progress note), **Total (`PKR 6,010`)**.
  - Primary CTA **`Continue as Guest`** (primary plum button) + subtle secondary `Sign in to checkout`.
- **1440 px Desktop:**
  - 8-column line item list left, 4-column sticky Server Quote Summary & Checkout CTA right.

### Screen 5: Guest Checkout (`/checkout`)
- **390 px Mobile:**
  - Minimal distraction-free header (Logo + `Back to bag` + Demo banner).
  - Step 1 — Guest Contact & Delivery Form: Full name, Email, Phone, Street address, City selector (`Lahore`, `Karachi`, `Islamabad`), with clear inline validation messages announced to screen readers.
  - Step 2 — Payment Method: `Cash on Delivery (COD)` selected by default + clearly labeled `Simulated Online Payment (Test Mode)`.
  - Step 3 — Order Review card with `Edit` links for Address & Bag, itemized server totals (`PKR 6,010 due on delivery`), terms notice, and full-width **`Place COD Order`** primary button.
- **1440 px Desktop:**
  - 7-column checkout form/review left, 5-column sticky order breakdown right.

### Screen 6: Owner Orders (`/admin/orders`)
- **390 px Mobile:**
  - Distinct dark-plum admin bar (`LOOM & PETAL · OWNER`) with concise tabs (`Overview`, `Orders`, `Products`, `Inventory`, `Settings`).
  - Search by order reference + status filter pills (`All`, `Placed`, `Packed`, `Shipped`, `Delivered`, `Cancelled`).
  - Stacked order cards showing reference (`LP-2026-...`), timestamp, city, item count, **PKR total**, separate `Fulfillment` (`Placed`) & `Payment` (`Unpaid COD`) badges, and `Open` action.
  - Detail drawer/page: immutable line-item snapshots, shipping info, one-tap workflow actions (`Mark Packed`, `Add Courier & Ship`, `Confirm COD Collection`, `Cancel / Return`), and timestamped audit timeline.
- **1440 px Desktop:**
  - Left admin sidebar (`240 px`) + full-width filter bar + structured orders table with side-by-side detail panel for rapid packing & dispatch.

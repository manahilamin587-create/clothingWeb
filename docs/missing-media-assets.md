# Missing Approved Photography Checklist

Generated from `npm run media:check` (`public/images/media-manifest.json`).

## Summary
- **Published style/colour combinations:** `46` (from `23` published styles in `Loom-Products.csv`; `1` draft style `rida-summer-pants` remains private).
- **Broken paths / missing files:** `0` (all 92 front+detail dev SVG placeholders exist and resolve cleanly).
- **Duplicate assignments:** `0`.
- **Approved portfolio photography currently supplied:** `0 / 92` front+detail slots, `0 / 46` back views, `0 / 5` lifestyle shots.

## Required Approved Assets Before Final Photography Launch
1. **Priority 1 — Hero & Walkthrough Star (`Noor Cotton Kurta`):**
   - `noor-cotton-kurta-indigo-front.webp`, `-detail.webp`, `-back.webp`
   - `noor-cotton-kurta-sand-front.webp`, `-detail.webp`, `-back.webp`
2. **Priority 2 — Remaining 44 Published Style/Colour Combinations:**
   - `88` matching `front.webp` + `detail.webp` (4:5 portrait, 800×1000+ px) and `44` matching `back.webp` views listed in `public/images/media-manifest.json`.
3. **Priority 3 — Lifestyle Collection Imagery (5 images):**
   - `hero-summer-loom.webp`
   - `category-kurtas.webp`, `category-sets.webp`, `category-shirts.webp`, `category-trousers.webp`
4. **Private Rights Proof:** Record source, license/ownership confirmation, and model/photographer rights privately before switching `approvedForPortfolio: true`.

> Regenerating SVG fixtures (`npm run media:placeholders`) does not touch `.webp`/`.avif` files; `npm run media:check` automatically prefers `.avif`/`.webp` when present.

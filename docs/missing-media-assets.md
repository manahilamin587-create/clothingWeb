# Media Assets & Provenance Checklist

Generated from `npm run media:check` (`public/images/media-manifest.json`).

## Summary
- **Published style/colour combinations:** `46` (from `23` published styles in `Loom-Products.csv`; `1` draft style `rida-summer-pants` remains unpublished and its concept files remain private outside `public/`).
- **Broken paths / missing files:** `0`.
- **Duplicate assignments:** `0`.
- **Integrated AI-generated portfolio concept WebPs (in `public/`):** `98` total:
  - `92 / 92` published front+detail product slots (100% of all `23` published styles × `2` colours each).
  - `6 / 6` editorial campaign slots (`hero-summer-loom`, `category-kurtas`, `category-sets`, `category-shirts`, `category-trousers`, `editorial-summer-loom`).
- **Remaining published local SVG placeholders:** `0 / 92`.
- **Optional back views pending:** `46 / 46` published colour combinations (front/detail images are never duplicated as back views).
- **Approved commercial retail photography:** `0` (all `98` public WebPs are explicitly tracked as `ai_generated_concept` synthetic portfolio demo imagery with `approvedForPortfolio: false`).

## Required Steps Before Commercial Retail Launch
1. **Verified Physical Product Photography:**
   - Replace all `92` AI-generated concept product images and `6` campaign concepts with verified studio/location photography of the actual physical garments.
2. **Optional Back Views (`46` colourways):**
   - Supply matching `<imageKey>-back.webp` views for published colourways as desired.
3. **Unpublished Draft (`rida-summer-pants`):**
   - Remains unpublished (`status = draft`); its 4 concept images are kept private outside the public directory and repository.
4. **Private Rights Ledger:**
   - Record photographer/model usage rights privately before flipping `approvedForPortfolio: true`.

> Running `npm run media:placeholders` only regenerates `.svg` fixtures and never overwrites `.webp` or `.avif` assets.

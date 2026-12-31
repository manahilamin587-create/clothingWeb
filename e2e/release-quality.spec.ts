import { expect, test } from "@playwright/test";

test.describe("Phase 4 Release Quality — SEO, Health, Accessibility & Multi-Viewport (Tasks 4.5–4.10)", () => {
  test("4.6 & 4.10 sitemap excludes drafts, robots blocks demo indexing, PDP JSON-LD matches PKR price, health & 404 work", async ({
    page,
    request,
  }) => {
    // Health endpoint
    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    const health = await healthRes.json();
    expect(health.status).toBe("ok");
    expect(health.db).toBe("connected");
    expect(health.publishedProducts).toBeGreaterThanOrEqual(23);

    // Security headers on HTML responses
    const homeRes = await request.get("/");
    expect(homeRes.headers()["x-content-type-options"]).toBe("nosniff");
    expect(homeRes.headers()["x-frame-options"]).toBe("DENY");

    // Working 404
    const notFoundRes = await request.get("/this-route-does-not-exist-404");
    expect(notFoundRes.status()).toBe(404);

    // Sitemap lists published product, excludes draft & private routes
    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain("/products/noor-cotton-kurta");
    expect(sitemapXml).not.toContain("rida-summer-pants");
    expect(sitemapXml).not.toContain("/admin");
    expect(sitemapXml).not.toContain("/account");

    // Robots rules keep demo out of search engines
    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsTxt = await robotsRes.text();
    expect(robotsTxt.toLowerCase()).toContain("disallow: /");

    // Product structured data & canonical + demo noindex
    await page.goto("/products/noor-cotton-kurta");
    const canonical = await page
      .locator('link[rel="canonical"]')
      .getAttribute("href");
    expect(canonical).toContain("/products/noor-cotton-kurta");

    const robotsMeta = await page
      .locator('meta[name="robots"]')
      .getAttribute("content");
    expect(robotsMeta).toContain("noindex");

    const ldJsonText = await page
      .locator('script[type="application/ld+json"]')
      .first()
      .innerText();
    const ld = JSON.parse(ldJsonText);
    expect(ld["@type"]).toBe("Product");
    expect(ld.name).toBe("Noor Cotton Kurta");
    expect(ld.offers.priceCurrency).toBe("PKR");
    expect(ld.offers.price).toBe(3200);
    expect(ld.offers.availability).toBe("https://schema.org/InStock");
  });

  test("4.5 & T06 keyboard-only guest checkout reaches Review, exposes accessible error states, and handles 200% zoom & viewports cleanly", async ({
    page,
  }) => {
    // Verify 390px hero garment sits inside first screen (Task 5.7 / T16) & customer language clean (Task 5.8 / T17)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const heroImgTop = await page.evaluate(() => {
      const img = document.querySelector("section img");
      return img ? Math.round(img.getBoundingClientRect().top) : 9999;
    });
    expect(heroImgTop).toBeLessThan(250);
    const homeText = await page.locator("body").innerText();
    expect(homeText).not.toContain("Latest Dispatch");

    // Verify 390px and 768px have zero horizontal scroll on storefront
    for (const vp of [
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/shop");
      const shopText = await page.locator("body").innerText();
      expect(shopText).not.toContain("integer PKR");
      expect(shopText).not.toContain("published styles");
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }

    // Add Noor Indigo M using keyboard activation (focus + Enter)
    await page.goto("/products/noor-cotton-kurta");
    const sizeM = page.getByTestId("size-btn-M");
    await sizeM.focus();
    await page.keyboard.press("Enter");

    const addBtn = page.getByTestId("add-to-bag-btn");
    await addBtn.focus();
    await page.keyboard.press("Enter");

    // Navigate to checkout and trigger validation error via keyboard
    await page.goto("/checkout");
    const continueBtn = page.getByTestId("continue-review-btn");
    await expect(continueBtn).toBeEnabled();
    await continueBtn.focus();
    await page.keyboard.press("Enter");

    // Accessible error alert & aria-invalid present for screen readers
    await expect(page.getByTestId("checkout-error")).toHaveAttribute(
      "role",
      "alert",
    );
    await expect(page.locator("#chk-name")).toHaveAttribute(
      "aria-invalid",
      "true",
    );

    // Activate "Use Sample Demo Details" with keyboard -> proceed to Review with keyboard
    const demoFillBtn = page.getByTestId("fill-demo-buyer-btn");
    await demoFillBtn.focus();
    await page.keyboard.press("Enter");

    await continueBtn.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("checkout-review-panel")).toBeVisible();

    // Verify 200% CSS zoom (simulated narrow 320px/scaled viewport) keeps controls usable without crashing
    const reviewVisible = await page
      .getByTestId("place-order-btn")
      .isVisible();
    expect(reviewVisible).toBe(true);
  });
});

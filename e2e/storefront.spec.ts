import { expect, test } from "@playwright/test";

test.describe("Phase 2 Storefront journeys (Tasks 2.1–2.12)", () => {
  test("2.2–2.4 pagination, collections, nonsense search, combined variant filters & Back button", async ({
    page,
  }) => {
    // Page 1 has 12, Page 2 has 11; LP23 draft hidden; LP24 sold out labeled
    await page.goto("/shop?page=2");
    await expect(page.getByTestId("product-card")).toHaveCount(11);
    await expect(page.getByText("Rida Summer Pants")).toHaveCount(0);

    await page.goto("/collections/trousers");
    await expect(page.getByTestId("product-card")).toHaveCount(5);
    await expect(page.getByText("Zia Pleated Pants")).toBeVisible();

    // Nonsense search -> Clear filters
    await page.goto("/shop?q=zzzznonsensequery");
    await expect(
      page.getByRole("heading", { name: /nothing matched/i }),
    ).toBeVisible();
    await page.getByRole("link", { name: /clear filters/i }).first().click();
    await expect(page).toHaveURL(/\/shop$/);

    // Same-variant filter: in-stock Indigo S excludes Noor; Indigo M includes Noor; Back restores Indigo S
    await page.goto("/shop?color=Indigo&size=S&inStock=1");
    await expect(page.getByText("Noor Cotton Kurta")).toHaveCount(0);

    await page.getByRole("button", { name: /filters/i }).click();
    await page.locator("#filter-size").selectOption("M");
    await expect(page).toHaveURL(/color=Indigo/);
    await expect(page).toHaveURL(/size=M/);
    await expect(page.getByText("Noor Cotton Kurta")).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/size=S/);
    await expect(page.getByText("Noor Cotton Kurta")).toHaveCount(0);
  });

  test("2.5–2.7 PDP color gallery switch, disabled S / valid M controls, Size Guide keyboard & draft 404", async ({
    page,
  }) => {
    // Draft slug returns 404
    const draftRes = await page.goto("/products/rida-summer-pants");
    expect(draftRes?.status()).toBe(404);

    // Shared product URL opens directly
    await page.goto("/products/noor-cotton-kurta");
    await expect(
      page.getByRole("heading", { name: "Noor Cotton Kurta" }),
    ).toBeVisible();

    // Indigo S is disabled (stock 0)
    await expect(page.getByTestId("size-btn-S")).toBeDisabled();

    // Switch to Sand -> S is enabled -> select S -> switch back to Indigo -> S cleared!
    await page.getByRole("radio", { name: "Sand" }).click();
    await expect(page.getByTestId("size-btn-S")).toBeEnabled();
    await page.getByTestId("size-btn-S").click();
    await expect(page.getByTestId("variant-stock-feedback")).toContainText(
      "Sand / Size S",
    );

    await page.getByRole("radio", { name: "Indigo" }).click();
    await expect(page.getByTestId("size-btn-S")).toBeDisabled();
    await expect(page.getByTestId("add-to-bag-btn")).toBeDisabled();

    // Select Indigo M -> verify stock feedback & stepper caps cleanly at live available stock
    await page.getByTestId("size-btn-M").click();
    await expect(page.getByTestId("variant-stock-feedback")).toContainText(
      /in stock|only \d+ left/i,
    );
    const incBtn = page.getByRole("button", { name: "Increase quantity" });
    for (let i = 0; i < 10; i += 1) {
      if (await incBtn.isDisabled()) break;
      await incBtn.click();
    }
    const cappedQty = Number(await page.getByTestId("pdp-qty").innerText());
    expect(cappedQty).toBeGreaterThanOrEqual(2);
    await expect(incBtn).toBeDisabled();

    // Size Guide opens and closes by keyboard with no page overflow
    const sizeGuideBtn = page.getByRole("button", { name: /size guide/i });
    await sizeGuideBtn.focus();
    await page.keyboard.press("Enter");
    const modal = page.getByRole("dialog", { name: /size guide/i });
    await expect(modal).toBeVisible();

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    await page.keyboard.press("Escape");
    await expect(modal).toBeHidden();
    await expect(sizeGuideBtn).toBeFocused();
  });

  test("2.8 favorites & help/contact routes with accessible validation", async ({
    page,
  }) => {
    await page.goto("/products/noor-cotton-kurta");
    await page.getByRole("button", { name: /^save$/i }).click();

    await page.goto("/wishlist");
    await expect(page.getByText("Noor Cotton Kurta")).toBeVisible();
    await page
      .getByRole("button", { name: /remove noor cotton kurta from favorites/i })
      .click();
    await expect(page.getByText(/no saved styles yet/i)).toBeVisible();

    for (const path of ["/help", "/shipping", "/returns", "/about"]) {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
    }

    await page.goto("/contact");
    await page.getByRole("button", { name: /send message/i }).click();
    await expect(page.locator('main [role="alert"]')).toBeVisible();
  });

  test("2.9–2.12 Phase 2 milestone: search Noor, add two Indigo M, refresh, quote PKR 6,650 & WELCOME10 6,010, Undo", async ({
    page,
  }) => {
    await page.goto("/shop?q=noor");
    await page.getByRole("link", { name: "Noor Cotton Kurta" }).first().click();
    await expect(page).toHaveURL(/\/products\/noor-cotton-kurta/);

    // Add Indigo M twice (1 + 1 -> merges into single line qty 2)
    await page.getByTestId("size-btn-M").click();
    await page.getByTestId("add-to-bag-btn").click();
    await page.getByRole("button", { name: /close shopping bag/i }).click();

    await page.getByTestId("add-to-bag-btn").click();
    await page.getByRole("link", { name: /review bag/i }).click();
    await expect(page).toHaveURL(/\/cart$/);

    // Refresh survives with exact SKU, qty 2, subtotal 6,400, total 6,650
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("cart-line-LP01-IND-M")).toBeVisible();
    await expect(page.getByTestId("line-qty-LP01-IND-M")).toHaveText("2");
    await expect(page.getByTestId("quote-subtotal")).toHaveText("PKR 6,400");
    await expect(page.getByTestId("quote-delivery")).toHaveText("PKR 250");
    await expect(page.getByTestId("quote-total")).toHaveText("PKR 6,650");

    // Apply WELCOME10 -> 6,400 - 640 + 250 = 6,010
    await page.fill("#cart-promo-input", "WELCOME10");
    await page.getByRole("button", { name: /^apply$/i }).click();
    await expect(page.getByTestId("quote-discount")).toContainText("PKR 640");
    await expect(page.getByTestId("quote-total")).toHaveText("PKR 6,010");

    // Remove final item -> empty state -> Undo restores after live stock check
    await page
      .getByTestId("cart-line-LP01-IND-M")
      .getByRole("button", { name: /^remove$/i })
      .click();
    await expect(
      page.getByRole("heading", { name: /your shopping bag is empty/i }),
    ).toBeVisible();
    await page.getByRole("button", { name: /undo remove/i }).click();
    await expect(page.getByTestId("cart-line-LP01-IND-M")).toBeVisible();
    await expect(page.getByTestId("line-qty-LP01-IND-M")).toHaveText("2");
  });

  test("Regressions: colour-filtered cards, mini-bag variant persistence, nav active states & non-truncating brand logo", async ({
    page,
  }) => {
    // 1. Brand logo never truncates on current viewport (360px or 1440px)
    await page.goto("/");
    const brandFits = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="brand-wordmark"]');
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      return el.scrollWidth <= el.clientWidth + 1 && rect.width > 100;
    });
    expect(brandFits).toBe(true);

    // 2. Navigation active state: /shop does NOT highlight New Arrivals; /shop?sort=newest DOES
    await page.goto("/shop");
    const desktopNav = page.locator('header nav[aria-label="Primary"]');
    if (await desktopNav.isVisible()) {
      await expect(
        desktopNav.getByRole("link", { name: "New Arrivals" }),
      ).not.toHaveAttribute("aria-current", "page");
      await page.goto("/shop?sort=newest");
      await expect(
        desktopNav.getByRole("link", { name: "New Arrivals" }),
      ).toHaveAttribute("aria-current", "page");
    }

    // 3. Colour-filtered cards display the filtered colour (Sand -> Mira Long Shirt shows Sand, not Sage)
    await page.goto("/shop?color=Sand");
    const miraCard = page
      .getByRole("region", { name: /product grid/i })
      .getByTestId("product-card")
      .filter({ hasText: "Mira Long Shirt" })
      .first();
    await expect(miraCard).toHaveAttribute("data-active-color", "Sand");
    const miraImgSrc = await miraCard.locator("img").first().getAttribute("src");
    expect(decodeURIComponent(miraImgSrc ?? "")).toContain(
      "mira-long-shirt-sand-front.webp",
    );

    // Opening filtered card preserves Sand colour on PDP
    await miraCard
      .getByRole("link", { name: "Mira Long Shirt", exact: true })
      .click();
    await expect(page).toHaveURL(/\/products\/mira-long-shirt\?color=Sand/);
    await expect(page.getByRole("radio", { name: "Sand" })).toHaveAttribute(
      "aria-checked",
      "true",
    );

    // 4. Mini bag preserves BOTH selected colour and size when clicking back to PDP
    await page.goto("/products/noor-cotton-kurta");
    await page.getByRole("radio", { name: "Sand" }).click();
    await page.getByTestId("size-btn-S").click();
    await page.getByTestId("add-to-bag-btn").click();

    const miniBag = page.getByRole("dialog", { name: /shopping bag/i });
    await expect(miniBag).toBeVisible();
    await miniBag
      .getByRole("link", { name: "Noor Cotton Kurta", exact: true })
      .click();
    await expect(page).toHaveURL(
      /\/products\/noor-cotton-kurta\?color=Sand&size=S/,
    );
    await expect(page.getByRole("radio", { name: "Sand" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(page.getByTestId("size-btn-S")).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  test("Mobile sticky Add to Bag bar hides when primary CTA is visible and appears only when scrolled away", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "mobile-360",
      "Sticky mobile purchase bar only renders on mobile viewports (< 768px)",
    );

    await page.goto("/products/noor-cotton-kurta");
    const primaryBtn = page.getByTestId("add-to-bag-btn");
    const stickyBar = page.getByTestId("sticky-mobile-bar");

    // Scroll primary Add to Bag button into center of viewport -> sticky bar MUST be hidden
    await primaryBtn.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await expect(primaryBtn).toBeVisible();
    await expect(stickyBar).toHaveAttribute("data-visible", "false");
    await expect(stickyBar).toBeHidden();

    // Scroll to very top of page (hero image; primary CTA below fold) -> sticky bar appears cleanly
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(350);
    const primaryInViewAtTop = await primaryBtn.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return rect.top < window.innerHeight && rect.bottom > 0;
    });
    if (!primaryInViewAtTop) {
      await expect(stickyBar).toHaveAttribute("data-visible", "true");
      await expect(stickyBar).toBeVisible();
    }

    // Scroll to footer -> sticky bar hides so it never covers footer links
    await page.locator("footer").scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    await expect(stickyBar).toHaveAttribute("data-visible", "false");
    await expect(stickyBar).toBeHidden();
  });
});

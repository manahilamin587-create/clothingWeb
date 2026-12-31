import { expect, test } from "@playwright/test";

test.describe("Task 1.4 clickable storefront shell", () => {
  test("home page and /shop render with no horizontal scroll and working Shop now link", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Loom & Petal/i);

    // Core landmarks & elements
    await expect(page.locator("header")).toBeVisible();
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();
    await expect(page.getByTestId("bag-count")).toHaveText("0");

    // Check no horizontal overflow on home
    const homeOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(homeOverflow).toBe(false);

    // Click primary Shop now CTA
    await page.getByRole("link", { name: /shop now/i }).click();
    await expect(page).toHaveURL(/\/shop$/);
    await expect(
      page.getByRole("heading", { name: /shop all/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: /the storefront catalog is not seeded yet/i,
      }),
    ).toBeVisible();

    // Check no horizontal overflow on /shop
    const shopOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(shopOverflow).toBe(false);
  });

  test("at 360px mobile menu opens, closes with Escape, and returns focus", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "mobile-360",
      "Mobile drawer test runs on 360px project",
    );

    await page.goto("/");

    const menuButton = page.getByRole("button", {
      name: /open navigation menu/i,
    });
    await expect(menuButton).toBeVisible();
    await menuButton.click();

    const drawer = page.getByRole("dialog", { name: /site navigation/i });
    await expect(drawer).toBeVisible();
    await expect(
      drawer.getByRole("button", { name: /close navigation menu/i }),
    ).toBeFocused();

    // Press Escape -> drawer closes and focus returns to menu toggle button
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(menuButton).toBeFocused();

    // Mobile search toggle opens search entry and navigates to /shop?q=noor
    await page.getByRole("button", { name: /open search/i }).click();
    const searchInput = page.locator("#mobile-header-search");
    await expect(searchInput).toBeVisible();
    await searchInput.fill("noor");
    await searchInput.press("Enter");
    await expect(page).toHaveURL(/\/shop\?q=noor/);
    await expect(
      page.getByRole("link", { name: /clear filters/i }),
    ).toBeVisible();
  });
});

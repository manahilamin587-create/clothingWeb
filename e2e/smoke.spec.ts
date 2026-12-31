import { expect, test } from "@playwright/test";

test.describe("Phase 1 storefront shell, catalog read, and route guards", () => {
  test("home page and /shop render live 23 published styles with no horizontal scroll", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Loom & Petal/i);

    // Core landmarks & elements
    await expect(page.locator("header")).toBeVisible();
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();
    await expect(page.getByTestId("bag-count")).toHaveText("0");

    const homeOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(homeOverflow).toBe(false);

    // Click primary Shop now CTA -> /shop reads 23 published styles (LP23 draft hidden)
    await page.getByRole("link", { name: /shop now/i }).click();
    await expect(page).toHaveURL(/\/shop$/);
    await expect(
      page.getByRole("heading", { name: /shop all/i }),
    ).toBeVisible();
    await expect(page.getByTestId("catalog-count")).toHaveText(
      "23 published styles",
    );
    await expect(page.getByTestId("product-card")).toHaveCount(23);
    await expect(page.getByText("Zia Pleated Pants")).toBeVisible();
    await expect(page.getByText("Rida Summer Pants")).toHaveCount(0);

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
    await expect(page.getByTestId("catalog-count")).toHaveText(
      "1 published style",
    );
    await expect(page.getByText("Noor Cotton Kurta")).toBeVisible();
  });

  test("guest visitors are redirected from /account and /admin and denied by /api/admin/stock", async ({
    page,
    request,
  }) => {
    await page.goto("/account");
    await expect(page).toHaveURL(/\/auth\/sign-in\?next=(\/|%2F)account/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/auth\/sign-in\?next=(\/|%2F)admin/);

    const apiRes = await request.post("/api/admin/stock", {
      data: {
        sku: "LP01-IND-M",
        delta: 1,
        reason: "Unauthorized test",
        actionKey: "unauth-test-001",
      },
    });
    expect(apiRes.status()).toBe(401);
  });
});

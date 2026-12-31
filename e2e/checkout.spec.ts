import { expect, test } from "@playwright/test";

test.describe("Phase 3 Checkout, Validation, Tracking & Access Guards", () => {
  test("3.1–3.2 guest checkout validation preserves safe inputs, applies WELCOME10 PKR 6,010, and supports Review + Edit", async ({
    page,
  }) => {
    // Seed guest bag with 2 x Noor Cotton Kurta Indigo M
    await page.goto("/products/noor-cotton-kurta");
    await page.getByTestId("size-btn-M").click();
    await page.getByRole("button", { name: "Increase quantity" }).click();
    await page.getByTestId("add-to-bag-btn").click();

    await page.goto("/checkout");
    await expect(
      page.getByRole("heading", { name: /delivery & payment/i }),
    ).toBeVisible();

    // Apply WELCOME10 and verify server quote PKR 6,010
    await page.fill("#chk-promo", "WELCOME10");
    await page.getByRole("button", { name: /^apply$/i }).click();
    await expect(page.getByTestId("chk-subtotal")).toHaveText("PKR 6,400");
    await expect(page.getByTestId("chk-discount")).toContainText("PKR 640");
    await expect(page.getByTestId("chk-delivery")).toHaveText("PKR 250");
    await expect(page.getByTestId("chk-total")).toHaveText("PKR 6,010");

    // Fill details with unsupported city ("Quetta") -> blocked, safe fields preserved
    await page.fill("#chk-name", "Amina Tariq");
    await page.fill("#chk-email", "amina@loomdemo.test");
    await page.fill("#chk-phone", "0300-1112233");
    await page.fill("#chk-address", "House 14, Street 6, Gulberg III");
    await page.fill("#chk-city", "Quetta");

    await page.getByTestId("continue-review-btn").click();
    await expect(page.getByTestId("checkout-error")).toBeVisible();
    await expect(page.locator("#chk-city-err")).toContainText(/lahore/i);

    // Safe entered fields stay intact
    await expect(page.locator("#chk-name")).toHaveValue("Amina Tariq");
    await expect(page.locator("#chk-email")).toHaveValue("amina@loomdemo.test");
    await expect(page.locator("#chk-phone")).toHaveValue("0300-1112233");
    await expect(page.locator("#chk-address")).toHaveValue(
      "House 14, Street 6, Gulberg III",
    );

    // Fix city to Lahore -> proceed to Review step with Edit controls
    await page.fill("#chk-city", "Lahore");
    await page.getByTestId("continue-review-btn").click();
    await expect(page.getByTestId("checkout-review-panel")).toBeVisible();
    await expect(page.getByTestId("place-order-btn")).toContainText(
      "PKR 6,010",
    );

    // Edit link returns to details without losing entered values
    await page.getByRole("button", { name: /^edit$/i }).first().click();
    await expect(page.locator("#chk-name")).toHaveValue("Amina Tariq");
    await expect(page.locator("#chk-city")).toHaveValue("Lahore");
  });

  test("3.5 & 3.9 invalid tracking link shows privacy-safe error and protected consoles redirect guests", async ({
    page,
  }) => {
    await page.goto("/track/not-a-valid-token-000000000");
    await expect(
      page.getByRole("heading", { name: /invalid, expired, or revoked/i }),
    ).toBeVisible();

    const robotsMeta = await page
      .locator('meta[name="robots"]')
      .getAttribute("content");
    expect(robotsMeta).toContain("noindex");

    await page.goto("/account/orders");
    await expect(page).toHaveURL(/\/auth\/sign-in/);

    await page.goto("/admin/orders");
    await expect(page).toHaveURL(/\/auth\/sign-in/);
  });
});

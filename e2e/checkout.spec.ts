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

  test("Delivery city sync (Karachi/Islamabad/Lahore), persistence across refresh, free shipping threshold & mobile checkout scroll", async ({
    page,
  }) => {
    // Empty checkout shows empty-bag state cleanly
    await page.goto("/checkout");
    await expect(
      page.getByRole("heading", { name: /your bag is empty/i }),
    ).toBeVisible();

    // Seed 3 x Noor Cotton Kurta Indigo M (3 x 3,200 = PKR 9,600 -> qualifies for Free shipping >= PKR 7,000)
    await page.goto("/products/noor-cotton-kurta");
    await page.getByTestId("size-btn-M").click();
    const incBtn = page.getByRole("button", { name: "Increase quantity" });
    await incBtn.click();
    await incBtn.click();
    await page.getByTestId("add-to-bag-btn").click();

    await page.goto("/cart");
    await expect(page.getByTestId("quote-subtotal")).toHaveText("PKR 9,600");
    await expect(page.getByTestId("quote-delivery")).toHaveText("Free");

    // Select Karachi in shopping bag & confirm persistence across reload
    await page.locator("#cart-city-select").selectOption("Karachi");
    await expect(page.getByText(/Delivery \(Karachi\)/i)).toBeVisible();
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("#cart-city-select")).toHaveValue("Karachi");
    await expect(page.getByText(/Delivery \(Karachi\)/i)).toBeVisible();

    // Proceed to checkout: city & sample demo details match Karachi
    await page.getByTestId("proceed-checkout-btn").click();
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.locator("#chk-city")).toHaveValue("Karachi");
    await expect(page.getByText(/Delivery \(Karachi\)/i)).toBeVisible();

    await page.getByTestId("fill-demo-buyer-btn").click();
    await expect(page.locator("#chk-address")).toHaveValue(
      "Flat 4B, Demo Avenue, Clifton Block 5",
    );
    await expect(page.locator("#chk-city")).toHaveValue("Karachi");

    // Scroll down to bottom of form (simulating mobile scroll position) and transition to Review
    await page.getByTestId("continue-review-btn").scrollIntoViewIfNeeded();
    await page.getByTestId("continue-review-btn").click();
    await expect(page.getByTestId("checkout-review-panel")).toBeVisible();
    await expect(page.getByTestId("checkout-review-panel")).toContainText(
      "Flat 4B, Demo Avenue, Clifton Block 5, Karachi",
    );

    // Verify checkout step heading is visible in viewport (not left scrolled at bottom) & focused
    await page.waitForTimeout(400);
    const reviewHeadingPos = await page.evaluate(() => {
      const heading = document.querySelector('[data-testid="checkout-step-heading"]');
      const header = document.querySelector("header");
      if (!heading) return { visibleBelowHeader: false, focused: false };
      const rect = heading.getBoundingClientRect();
      const headerH = header ? header.getBoundingClientRect().height : 0;
      return {
        visibleBelowHeader: rect.top >= headerH - 8 && rect.bottom <= window.innerHeight,
        focused: document.activeElement === heading,
      };
    });
    expect(reviewHeadingPos.visibleBelowHeader).toBe(true);
    expect(reviewHeadingPos.focused).toBe(true);

    // Switch city to Islamabad on return to details and confirm summary syncs
    await page.getByRole("button", { name: /^edit$/i }).first().click();
    await page.fill("#chk-city", "Islamabad");
    await expect(page.getByText(/Delivery \(Islamabad\)/i)).toBeVisible();
  });
});

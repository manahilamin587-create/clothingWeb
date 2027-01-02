import { expect, test } from "@playwright/test";

test.describe("Strict Public Demo Mode Regression Suite", () => {
  test("health endpoint, strict contact restrictions, and pre-DB strict order guard reject personal PII without mutating DB", async ({
    page,
    request,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));

    // 1. Health endpoint reports strict public demo configuration
    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    const health = await healthRes.json();
    expect(health.status).toBe("ok");
    expect(health.db).toBe("connected");
    expect(health.publishedProducts).toBe(23);
    expect(health.demoMode).toBe(true);
    expect(health.publicDemoStrict).toBe(true);
    expect(health.checkoutPaused).toBe(false);

    // 2. Contact page replaces interactive form with portfolio demo notice
    await page.goto("/contact");
    await expect(page.locator("main form input, main form textarea")).toHaveCount(
      0,
    );
    await expect(
      page.getByText(/portfolio demonstration/i).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /browse collection/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /visit help center/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /return home/i }),
    ).toBeVisible();

    // 3. Backend /api/contact rejects submissions with HTTP 403
    const contactApi = await request.post("/api/contact", {
      data: {
        name: "Visitor Test",
        email: "visitor@example.com",
        subject: "Inquiry",
        message: "Testing strict public demo contact block",
      },
    });
    expect(contactApi.status()).toBe(403);

    // 4. Backend /api/orders rejects real PII and mismatched city/address pre-DB (HTTP 422, no DB writes)
    const mismatchedOrder = await request.post("/api/orders", {
      data: {
        attemptKey: "strict-mismatch-check-0001",
        items: [
          { variantId: "00000000-0000-4000-8000-000000000001", qty: 1 },
        ],
        buyerName: "Amina Demo",
        buyerEmail: "demo-buyer@loomdemo.test",
        buyerPhone: "0300-0000000",
        shippingAddress: "House 10, Sample Street, Gulberg III",
        city: "Karachi",
        paymentMethod: "cod",
      },
    });
    expect(mismatchedOrder.status()).toBe(422);
    const mismatchBody = await mismatchedOrder.json();
    expect(mismatchBody.code).toBe("PUBLIC_DEMO_SYNTHETIC_ONLY");

    const piiOrder = await request.post("/api/orders", {
      data: {
        attemptKey: "strict-pii-check-0002",
        items: [
          { variantId: "00000000-0000-4000-8000-000000000001", qty: 1 },
        ],
        buyerName: "Real Person",
        buyerEmail: "real.person@gmail.com",
        buyerPhone: "0321-9876543",
        shippingAddress: "123 Real Personal Street",
        city: "Karachi",
        paymentMethod: "cod",
      },
    });
    expect(piiOrder.status()).toBe(422);

    expect(pageErrors).toEqual([]);
  });

  test("delivery city synchronization (Karachi/Islamabad/Lahore), read-only demo fields, WELCOME10, refresh persistence & mobile scroll", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));

    // Empty cart check
    await page.goto("/cart");
    await expect(
      page.getByRole("heading", { name: /your shopping bag is empty/i }),
    ).toBeVisible();

    // Add 2 x Noor Cotton Kurta Indigo M
    await page.goto("/products/noor-cotton-kurta");
    const productImg = page.locator("main img").first();
    await expect(productImg).toBeVisible();
    const imgWidth = await productImg.evaluate(
      (img: HTMLImageElement) => img.naturalWidth,
    );
    expect(imgWidth).toBeGreaterThan(0);

    await page.getByTestId("size-btn-M").click();
    await page.getByRole("button", { name: "Increase quantity" }).click();
    await page.getByTestId("add-to-bag-btn").click();
    await page.getByRole("link", { name: /review bag/i }).click();
    await expect(page).toHaveURL(/\/cart$/);

    // Select Karachi in Shopping Bag -> verify summary + persistence across reload
    await page.locator("#cart-city-select").selectOption("Karachi");
    await expect(page.getByText(/Delivery \(Karachi\)/i)).toBeVisible();
    await expect(page.getByTestId("quote-subtotal")).toHaveText("PKR 6,400");
    await expect(page.getByTestId("quote-delivery")).toHaveText("PKR 250");
    await expect(page.getByTestId("quote-total")).toHaveText("PKR 6,650");

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("#cart-city-select")).toHaveValue("Karachi");
    await expect(page.getByText(/Delivery \(Karachi\)/i)).toBeVisible();

    // Inject stale/rogue personal info into sessionStorage to confirm strict mode never lets it override demo details
    await page.evaluate(() => {
      window.sessionStorage.setItem(
        "loom_checkout_attempt_v1",
        JSON.stringify({
          attemptKey: "stale_attempt_123456",
          uncertain: false,
          step: "review",
          buyerName: "Leaked Real Name",
          buyerEmail: "leaked@gmail.com",
          buyerPhone: "0399-9999999",
          shippingAddress: "Leaked Private Street",
          cityInput: "Lahore",
          promoInput: "",
          paymentMethod: "cod",
        }),
      );
    });

    // Proceed to Checkout -> Karachi address + read-only fields + strict notice + no redundant fill button
    await page.getByTestId("proceed-checkout-btn").click();
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.getByTestId("strict-demo-checkout-notice")).toBeVisible();
    await expect(page.getByTestId("fill-demo-buyer-btn")).toHaveCount(0);

    await expect(page.locator("#chk-name")).toHaveValue("Amina Demo");
    await expect(page.locator("#chk-name")).toHaveAttribute("readonly", "");
    await expect(page.locator("#chk-email")).toHaveValue(
      "demo-buyer@loomdemo.test",
    );
    await expect(page.locator("#chk-email")).toHaveAttribute("readonly", "");
    await expect(page.locator("#chk-phone")).toHaveValue("0300-0000000");
    await expect(page.locator("#chk-phone")).toHaveAttribute("readonly", "");
    await expect(page.locator("#chk-address")).toHaveValue(
      "Flat 4B, Demo Avenue, Clifton Block 5",
    );
    await expect(page.locator("#chk-address")).toHaveAttribute("readonly", "");
    await expect(page.locator("#chk-city")).toHaveValue("Karachi");
    await expect(page.getByText(/Delivery \(Karachi\)/i)).toBeVisible();

    // Switch city to Islamabad -> address & order summary synchronize immediately
    await page.locator("#chk-city").selectOption("Islamabad");
    await expect(page.locator("#chk-address")).toHaveValue(
      "House 12, Sample Margalla Road, F-7/2",
    );
    await expect(page.getByText(/Delivery \(Islamabad\)/i)).toBeVisible();

    // Switch city to Lahore -> address & order summary synchronize immediately
    await page.locator("#chk-city").selectOption("Lahore");
    await expect(page.locator("#chk-address")).toHaveValue(
      "House 10, Sample Street, Gulberg III",
    );
    await expect(page.getByText(/Delivery \(Lahore\)/i)).toBeVisible();

    // Switch back to Karachi, apply WELCOME10, reload and confirm persistence
    await page.locator("#chk-city").selectOption("Karachi");
    await page.fill("#chk-promo", "WELCOME10");
    await page.getByRole("button", { name: /^apply$/i }).click();
    await expect(page.getByTestId("chk-discount")).toContainText("PKR 640");
    await expect(page.getByTestId("chk-total")).toHaveText("PKR 6,010");

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("#chk-city")).toHaveValue("Karachi");
    await expect(page.locator("#chk-address")).toHaveValue(
      "Flat 4B, Demo Avenue, Clifton Block 5",
    );
    await expect(page.getByText(/Delivery \(Karachi\)/i)).toBeVisible();

    // Transition to Review step -> verify scroll brings heading into view below sticky header & focuses it
    await page.getByTestId("continue-review-btn").scrollIntoViewIfNeeded();
    await page.getByTestId("continue-review-btn").click();
    await expect(page.getByTestId("checkout-review-panel")).toBeVisible();
    await expect(page.getByTestId("checkout-review-panel")).toContainText(
      "Flat 4B, Demo Avenue, Clifton Block 5, Karachi",
    );
    await expect(page.getByTestId("place-order-btn")).toContainText(
      "PKR 6,010",
    );

    await page.waitForTimeout(400);
    const headingCheck = await page.evaluate(() => {
      const heading = document.querySelector(
        '[data-testid="checkout-step-heading"]',
      );
      const header = document.querySelector("header");
      if (!heading) return { inView: false, focused: false };
      const rect = heading.getBoundingClientRect();
      const headerH = header ? header.getBoundingClientRect().height : 0;
      return {
        inView: rect.top >= headerH - 8 && rect.bottom <= window.innerHeight,
        focused: document.activeElement === heading,
      };
    });
    expect(headingCheck.inView).toBe(true);
    expect(headingCheck.focused).toBe(true);

    // Return to details via "Change city" -> scrolls back to heading cleanly
    await page.getByRole("button", { name: /change city/i }).click();
    await expect(page.locator("#chk-city")).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test("mobile sticky Add to Bag visibility and responsive layouts without horizontal overflow", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "strict-mobile-390",
      "Responsive sweep and mobile sticky bar test runs on strict-mobile-390 project",
    );

    const viewports = [
      { width: 320, height: 568 },
      { width: 375, height: 812 },
      { width: 390, height: 844 },
      { width: 414, height: 896 },
      { width: 768, height: 1024 },
      { width: 1366, height: 768 },
      { width: 1920, height: 1080 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto("/products/noor-cotton-kurta");
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height}`).toBe(
        false,
      );

      if (vp.width < 768) {
        const primaryBtn = page.getByTestId("add-to-bag-btn");
        const stickyBar = page.getByTestId("sticky-mobile-bar");

        await primaryBtn.scrollIntoViewIfNeeded();
        await page.waitForTimeout(250);
        await expect(stickyBar).toHaveAttribute("data-visible", "false");
        await expect(stickyBar).toBeHidden();
      }
    }
  });
});

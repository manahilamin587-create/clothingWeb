import { expect, test } from "@playwright/test";

test("home page renders with no horizontal scroll", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Loom & Petal|Create Next App/i);

  const overflow = await page.evaluate(() => {
    return (
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth
    );
  });

  expect(overflow).toBe(false);
});

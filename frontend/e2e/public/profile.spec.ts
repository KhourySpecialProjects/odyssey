import { test, expect } from "@playwright/test";

test.describe("Public Profile Page", () => {
  test("non-existent profile shows Profile Not Found", async ({ page }) => {
    await page.goto("/prof/nonexistentuser99999");
    await expect(
      page.getByRole("heading", { name: "Profile Not Found" }),
    ).toBeVisible();
    await expect(
      page.getByText("This profile is either private or does not exist."),
    ).toBeVisible();
  });

  test("private profile shows private profile message", async ({ page }) => {
    await page.goto("/prof/testuser");
    await expect(
      page.getByRole("heading", { name: "Profile Not Found" }),
    ).toBeVisible();
  });
});

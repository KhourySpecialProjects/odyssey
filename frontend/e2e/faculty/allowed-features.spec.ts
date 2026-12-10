import { test, expect } from "@playwright/test";

test.describe("Faculty Navigation Tests", () => {
  test.use({
    storageState: "e2e/faculty/auth.json",
  });

  test("can access Activity page", async ({ page }) => {
    await page.goto("/home");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("h1")).toContainText(/Hi,/);
  });

  test("can access Explore page", async ({ page }) => {
    await page.goto("/explore");
    await expect(page.getByRole("heading", { name: "Explore" })).toBeVisible();
  });

  test("can access Settings page", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.locator("h1")).toContainText("Profile");
  });

  test("can access a droplet page", async ({ page }) => {
    await page.goto("/d/building-your-first-app-wolly-s-mobile");
    await expect(page.locator("h1")).toContainText("Building Your First App");
  });

  test("can access group dashboard", async ({ page }) => {
    await page.goto("/g/dashboard");
    await expect(page.locator("h1")).not.toContainText("Page Not Found");
  });
});

test.describe("Faculty Workflow Tests", () => {
  test.use({
    storageState: "e2e/faculty/auth.json",
  });

  test("Activity page sidebar tabs work", async ({ page }) => {
    await page.goto("/home");
    await page.getByRole("button", { name: "Droplets" }).click();
    await page.waitForLoadState("networkidle");
  });

  test("can view a playlist and see Add to My Playlists button", async ({
    page,
  }) => {
    await page.goto("/p/react");
    await expect(page.locator("h1")).toContainText("React");
    await expect(
      page.getByRole("button", { name: /Add to My Playlists/i }),
    ).toBeVisible();
  });
});

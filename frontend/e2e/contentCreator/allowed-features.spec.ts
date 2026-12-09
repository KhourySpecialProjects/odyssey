import { test, expect } from "@playwright/test";

test.describe("Content Creator Navigation Tests", () => {
  test.use({
    storageState: "e2e/contentCreator/auth.json",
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

  test("can access droplet creation page", async ({ page }) => {
    await page.goto("/new/droplet");
    await expect(
      page.getByRole("dialog", { name: "New droplet" }),
    ).toBeVisible();
  });

  test("can access playlist creation page", async ({ page }) => {
    await page.goto("/new/playlist");
    await expect(page.locator("h1")).not.toContainText("Page Not Found");
  });

  test("can access a droplet page", async ({ page }) => {
    await page.goto("/d/building-your-first-app-wolly-s-mobile");
    await expect(page.locator("h1")).toContainText("Building Your First App");
  });

  test("can access a playlist page", async ({ page }) => {
    await page.goto("/p/react");
    await expect(page.locator("h1")).toContainText("React");
  });
});

test.describe("Content Creator Workflow Tests", () => {
  test.use({
    storageState: "e2e/contentCreator/auth.json",
  });

  test("Activity page sidebar tabs work", async ({ page }) => {
    await page.goto("/home");

    await page.getByRole("button", { name: "Droplets" }).click();
    await page.waitForLoadState("networkidle");

    await page.getByRole("button", { name: "Playlists" }).click();
    await page.waitForLoadState("networkidle");
  });

  test("Settings page form fields are visible", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("textbox", { name: /Bio/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Save/i })).toBeVisible();
  });
});

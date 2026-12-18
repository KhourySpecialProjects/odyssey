import { test, expect } from "@playwright/test";

// One click on a docs nav link must open that page. On Next 15.5 these clicks
// often hung (the URL never changed) until app/(general)/docs/loading.tsx gave
// each docs page its own loading boundary.
test("docs nav opens each page on the first click", async ({ page }) => {
  await page.goto("/docs/create/overview");
  const nav = page.getByRole("navigation", { name: "Docs" });
  for (const [title, path] of [
    ["Build your lessons", "/docs/lessons"],
    ["Fill in the Overview", "/docs/create/overview"],
    ["Glossary", "/docs/glossary"],
    ["Build your lessons", "/docs/lessons"],
    ["Use the draft editor", "/docs/create/editor"],
    ["Odyssey docs", "/docs"],
  ]) {
    await page.waitForLoadState("networkidle");
    await nav.getByRole("link", { name: title, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`), { timeout: 5000 });
    await expect(
      page.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
  }
});

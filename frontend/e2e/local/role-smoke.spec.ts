import { expect, test } from "@playwright/test";
import { authStateFor, localSignInEnabled, seededUsers } from "../auth-state";

// Runs only on the throwaway local stack; against dev it is skipped.
const isLocal = (url?: string) =>
  ["localhost", "127.0.0.1"].includes(new URL(url ?? "http://x").hostname);

/** A page each role may open, beyond /home. */
const ALLOWED_PAGE: Record<string, string> = {
  user: "/d/verify-classic-droplet",
  contentCreator: "/new/droplet",
  contentEditor: "/explore",
  faculty: "/explore",
  systemAdmin: "/admin",
};

for (const { email, role, folder } of seededUsers()) {
  test.describe(`${role} (local test sign-in)`, () => {
    test.skip(
      ({ baseURL }) => !localSignInEnabled() || !isLocal(baseURL),
      "needs E2E_TEST_SIGNIN=1 and a local E2E_BASE_URL",
    );
    test.use({ storageState: authStateFor(folder) });

    test("session shows this role's email and roles", async ({ request }) => {
      const res = await request.get("/api/auth/session");
      const session = await res.json();
      expect(session.user.email).toBe(email);
      expect(session.user.roles).toEqual([role]);
    });

    test("lands on a page it may see", async ({ page }) => {
      test.setTimeout(90_000); // the first hit on a route is slow
      await page.goto("/home");
      await expect(page).toHaveURL(/\/home/);
      const res = await page.goto(ALLOWED_PAGE[folder]);
      expect(res?.status()).toBe(200);
      await expect(page).toHaveURL(new RegExp(ALLOWED_PAGE[folder]));
    });
  });
}

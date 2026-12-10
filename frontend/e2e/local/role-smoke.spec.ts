import { expect, test } from "@playwright/test";
import {
  authStateFor,
  isLocalUrl,
  localSignInEnabled,
  seededUsers,
} from "../auth-state";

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
      ({ baseURL }) => !localSignInEnabled() || !isLocalUrl(baseURL),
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
      expect(new URL(page.url()).pathname).toBe(ALLOWED_PAGE[folder]);
    });
  });
}

test.describe("refused sign-ins (local test sign-in)", () => {
  test.skip(
    ({ baseURL }) => !localSignInEnabled() || !isLocalUrl(baseURL),
    "needs E2E_TEST_SIGNIN=1 and a local E2E_BASE_URL",
  );

  const secret = process.env.E2E_TEST_SIGNIN_SECRET ?? "";
  const cases = [
    ["unseeded email", "verify-x@example.test", secret],
    ["real-looking email", "someone@northeastern.edu", secret],
    ["wrong secret", "verify-user@example.test", "wrong"],
    ["empty secret", "verify-user@example.test", ""],
  ];

  for (const [name, email, pass] of cases) {
    test(`refuses ${name}`, async ({ playwright, baseURL }) => {
      const ctx = await playwright.request.newContext({ baseURL });
      const { csrfToken } = await (await ctx.get("/api/auth/csrf")).json();
      await ctx.post("/api/auth/callback/e2e-test", {
        form: { csrfToken, email, secret: pass, json: "true" },
      });
      expect(await (await ctx.get("/api/auth/session")).json()).toEqual({});
      await ctx.dispose();
    });
  }
});

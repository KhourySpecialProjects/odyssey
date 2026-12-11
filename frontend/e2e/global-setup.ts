import type { FullConfig } from "@playwright/test";
import fs from "node:fs";
import { isLocalUrl, localSignInEnabled, seededUsers } from "./auth-state";

/** Signs in each seeded role on the local stack and saves e2e/.auth/<role>.json. */
export default async function globalSetup(config: FullConfig) {
  if (!localSignInEnabled()) return;
  const { request } = await import("@playwright/test");

  const baseURL = config.projects[0].use.baseURL ?? "";
  if (!isLocalUrl(baseURL)) {
    throw new Error("E2E_TEST_SIGNIN=1 needs a local E2E_BASE_URL");
  }
  const secret = process.env.E2E_TEST_SIGNIN_SECRET;
  if (!secret) throw new Error("E2E_TEST_SIGNIN_SECRET is not set");

  fs.mkdirSync("e2e/.auth", { recursive: true });
  for (const { email, folder } of seededUsers()) {
    const ctx = await request.newContext({ baseURL });
    try {
      const { csrfToken } = (await (
        await ctx.get("/api/auth/csrf")
      ).json()) as {
        csrfToken: string;
      };
      await ctx.post("/api/auth/callback/e2e-test", {
        form: { csrfToken, email, secret, json: "true" },
      });
      const session = (await (await ctx.get("/api/auth/session")).json()) as {
        user?: { email?: string };
      };
      if (session.user?.email !== email) {
        throw new Error(`Test sign-in failed for ${email}`);
      }
      await ctx.storageState({ path: `e2e/.auth/${folder}.json` });
    } finally {
      await ctx.dispose();
    }
  }
}

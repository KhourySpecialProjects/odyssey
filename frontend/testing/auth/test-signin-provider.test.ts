import { buildProviders } from "@/lib/auth/options";
import type { CredentialsConfig } from "next-auth/providers/credentials";

jest.mock("server-only", () => ({}));
jest.mock("@/lib/utils", () => ({ fetchAPI: jest.fn() }));
jest.mock("@/lib/auth/azure", () => ({
  getUserProfile: jest.fn(),
  getUserPhoto: jest.fn(),
}));
jest.mock("@/lib/requests/authorized-user-server", () => ({
  fetchIsAuthorizedUser: jest.fn(),
}));

const SECRET = "y".repeat(40);
const BASE = {
  AZURE_AD_CLIENT_ID: "dummy",
  AZURE_AD_CLIENT_SECRET: "dummy",
  GITHUB_CLIENT_ID: "dummy",
  GITHUB_CLIENT_SECRET: "dummy",
};
const LOCAL = {
  ...BASE,
  E2E_TEST_SIGNIN: "1",
  E2E_TEST_SIGNIN_SECRET: SECRET,
  NEXTAUTH_URL: "http://127.0.0.1:3000",
  APP_URL: "http://127.0.0.1:3000",
  STRAPI_API_URL: "http://127.0.0.1:1337",
  NEXT_PUBLIC_STRAPI_API_URL: "http://127.0.0.1:1337",
};

const ids = (env: Record<string, string | undefined>) =>
  buildProviders(env).map((p) => p.options?.id ?? p.id);

describe("buildProviders", () => {
  it("registers only Azure and GitHub when the flag is off", () => {
    expect(ids(BASE)).toEqual(["azure-ad", "github"]);
    expect(ids({ ...LOCAL, E2E_TEST_SIGNIN: "true" })).toEqual([
      "azure-ad",
      "github",
    ]);
  });

  it("adds e2e-test on a local config", () => {
    expect(ids(LOCAL)).toEqual(["azure-ad", "github", "e2e-test"]);
  });

  it("throws, so the app cannot start, when a URL is not local", () => {
    expect(() =>
      buildProviders({
        ...LOCAL,
        NEXTAUTH_URL: "https://dev.khouryodyssey.org",
      }),
    ).toThrow("NEXTAUTH_URL");
  });

  describe("authorize", () => {
    const authorize = (credentials: Record<string, string> | undefined) => {
      const provider = buildProviders(LOCAL).at(-1) as unknown as {
        options: CredentialsConfig;
      };
      return provider.options.authorize(credentials as never, {} as never);
    };

    it("returns id, email and name, and no role", async () => {
      expect(
        await authorize({ email: "Verify-User@example.test", secret: SECRET }),
      ).toEqual({
        id: "verify-user@example.test",
        email: "verify-user@example.test",
        name: "verify-user",
      });
    });

    it.each([
      { email: "verify-x@example.test", secret: SECRET },
      { email: "someone@northeastern.edu", secret: SECRET },
      { email: "verify-user@example.test", secret: "wrong" },
      { email: "verify-user@example.test", secret: "" },
      { email: "verify-user@example.test" },
      undefined,
    ])("returns null for %p", async (credentials) => {
      expect(await authorize(credentials as never)).toBeNull();
    });
  });
});

describe("getLoginProviders with the test sign-in enabled", () => {
  it("never lists e2e-test", () => {
    jest.resetModules();
    jest.doMock("@/lib/auth/options", () => ({
      authOptions: { providers: buildProviders(LOCAL) },
    }));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getLoginProviders: list } = require("@/lib/auth/login-providers");
    expect(Object.keys(list())).toEqual(["azure-ad", "github"]);
  });
});

import { checkTestSignIn, testSignInState } from "@/lib/auth/test-signin";

jest.mock("server-only", () => ({}));

const SECRET = "x".repeat(32);
const LOCAL = {
  E2E_TEST_SIGNIN: "1",
  E2E_TEST_SIGNIN_SECRET: SECRET,
  NEXTAUTH_URL: "http://127.0.0.1:3000",
  APP_URL: "http://127.0.0.1:3000",
  STRAPI_API_URL: "http://localhost:1337",
  NEXT_PUBLIC_STRAPI_API_URL: "http://127.0.0.1:1337",
};
const URL_VARS = [
  "NEXTAUTH_URL",
  "APP_URL",
  "STRAPI_API_URL",
  "NEXT_PUBLIC_STRAPI_API_URL",
] as const;

describe("testSignInState", () => {
  it.each([undefined, "", "true", "0", " 1", "1 ", "yes"])(
    "is disabled for flag %p, even with a non-local URL",
    (flag) => {
      const env = {
        ...LOCAL,
        E2E_TEST_SIGNIN: flag,
        NEXTAUTH_URL: "https://x.org",
      };
      expect(testSignInState(env)).toEqual({ enabled: false });
    },
  );

  it("is enabled on a local config and reads the seeded emails", () => {
    const state = testSignInState(LOCAL);
    expect(state.enabled).toBe(true);
    if (state.enabled) {
      expect(state.emails.has("verify-user@example.test")).toBe(true);
      expect(state.emails.size).toBe(5);
    }
  });

  it.each(URL_VARS)("throws naming %s when it is missing", (name) => {
    expect(() => testSignInState({ ...LOCAL, [name]: undefined })).toThrow(
      name,
    );
  });

  it.each(URL_VARS)("throws naming %s when it is unparsable", (name) => {
    expect(() => testSignInState({ ...LOCAL, [name]: "not a url" })).toThrow(
      name,
    );
  });

  it.each([
    "https://example.org",
    "https://dev.khouryodyssey.org",
    "https://localhost:3000",
    "http://localhost.evil.com",
    "http://127.0.0.1.nip.io",
    "http://user@localhost@evil.com",
    "http://localhost@evil.com",
    "http://evil.com/localhost",
    "http://evil.com?x=127.0.0.1",
    "http://localhost:80@evil.com",
    "http://user:pw@localhost:3000",
    "http://[::1]:3000",
    "http://0.0.0.0:3000",
    "ftp://localhost",
  ])("throws for non-local value %s in each URL variable", (value) => {
    for (const name of URL_VARS) {
      expect(() => testSignInState({ ...LOCAL, [name]: value })).toThrow(name);
    }
  });

  it.each([undefined, "", "x".repeat(31)])("throws for secret %p", (secret) => {
    expect(() =>
      testSignInState({ ...LOCAL, E2E_TEST_SIGNIN_SECRET: secret }),
    ).toThrow("E2E_TEST_SIGNIN_SECRET");
  });

  it("never puts the secret in an error", () => {
    const env = { ...LOCAL, E2E_TEST_SIGNIN_SECRET: "short-secret" };
    expect(() => testSignInState(env)).not.toThrow(/short-secret/);
  });
});

describe("checkTestSignIn", () => {
  const state = testSignInState(LOCAL) as Extract<
    ReturnType<typeof testSignInState>,
    { enabled: true }
  >;

  it("accepts a seeded email with the secret", () => {
    expect(checkTestSignIn(state, "verify-faculty@example.test", SECRET)).toBe(
      "verify-faculty@example.test",
    );
  });

  it("accepts mixed case and whitespace in the email", () => {
    expect(
      checkTestSignIn(state, "  Verify-User@Example.TEST \n", SECRET),
    ).toBe("verify-user@example.test");
  });

  it.each([
    "verify-x@example.test",
    "someone@northeastern.edu",
    "",
    "verify-user@example.test.evil.com",
  ])("refuses unseeded email %p", (email) => {
    expect(checkTestSignIn(state, email, SECRET)).toBeNull();
  });

  it.each(["", "wrong", "x".repeat(33), SECRET.slice(1), `${SECRET} `])(
    "refuses secret %p without throwing",
    (secret) => {
      expect(
        checkTestSignIn(state, "verify-user@example.test", secret),
      ).toBeNull();
    },
  );

  it.each([undefined, null, 42, {}, ["verify-user@example.test"]])(
    "refuses non-string input %p",
    (value) => {
      expect(checkTestSignIn(state, value, SECRET)).toBeNull();
      expect(
        checkTestSignIn(state, "verify-user@example.test", value),
      ).toBeNull();
    },
  );
});

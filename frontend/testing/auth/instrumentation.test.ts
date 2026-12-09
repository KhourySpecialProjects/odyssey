import { register } from "@/instrumentation";

jest.mock("server-only", () => ({}));

describe("instrumentation register", () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original };
  });

  it("refuses to start with the flag on and a non-local URL", async () => {
    Object.assign(process.env, {
      NEXT_RUNTIME: "nodejs",
      E2E_TEST_SIGNIN: "1",
      E2E_TEST_SIGNIN_SECRET: "z".repeat(40),
      NEXTAUTH_URL: "https://example.org",
    });
    await expect(register()).rejects.toThrow("NEXTAUTH_URL");
  });

  it("does nothing with the flag unset", async () => {
    Object.assign(process.env, { NEXT_RUNTIME: "nodejs" });
    delete process.env.E2E_TEST_SIGNIN;
    await expect(register()).resolves.toBeUndefined();
  });

  it("does nothing outside the nodejs runtime", async () => {
    Object.assign(process.env, { NEXT_RUNTIME: "edge", E2E_TEST_SIGNIN: "1" });
    await expect(register()).resolves.toBeUndefined();
  });
});

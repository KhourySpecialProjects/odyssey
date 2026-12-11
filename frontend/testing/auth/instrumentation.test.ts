import { register } from "@/instrumentation";

jest.mock("server-only", () => ({}));

describe("instrumentation register", () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original };
  });

  it("exits the process with the flag on and a non-local URL", async () => {
    Object.assign(process.env, {
      NEXT_RUNTIME: "nodejs",
      E2E_TEST_SIGNIN: "1",
      E2E_TEST_SIGNIN_SECRET: "z".repeat(40),
      NEXTAUTH_URL: "https://example.org",
    });
    const exit = jest
      .spyOn(process, "exit")
      .mockImplementation((() => undefined) as never);
    const log = jest
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    await register();
    expect(exit).toHaveBeenCalledWith(1);
    expect(log).toHaveBeenCalledWith(expect.stringContaining("NEXTAUTH_URL"));
    exit.mockRestore();
    log.mockRestore();
  });

  it("does nothing with the flag unset", async () => {
    Object.assign(process.env, { NEXT_RUNTIME: "nodejs" });
    delete process.env.E2E_TEST_SIGNIN;
    const exit = jest
      .spyOn(process, "exit")
      .mockImplementation((() => undefined) as never);
    await expect(register()).resolves.toBeUndefined();
    expect(exit).not.toHaveBeenCalled();
    exit.mockRestore();
  });

  it("does nothing outside the nodejs runtime", async () => {
    Object.assign(process.env, { NEXT_RUNTIME: "edge", E2E_TEST_SIGNIN: "1" });
    const exit = jest
      .spyOn(process, "exit")
      .mockImplementation((() => undefined) as never);
    await expect(register()).resolves.toBeUndefined();
    expect(exit).not.toHaveBeenCalled();
    exit.mockRestore();
  });
});

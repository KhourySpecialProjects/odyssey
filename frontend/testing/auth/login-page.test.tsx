import { render, screen, fireEvent } from "@testing-library/react";
import { signIn } from "next-auth/react";
import SignIn from "@/app/(general)/auth/login/page";

jest.mock("next-auth/react", () => ({ signIn: jest.fn() }));
jest.mock("@/components/gradient-bg", () => ({
  GradientBackground: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
jest.mock("@/lib/auth/login-providers", () => ({
  getLoginProviders: () => ({
    "azure-ad": { id: "azure-ad", name: "Azure Active Directory" },
  }),
}));

const renderPage = async (searchParams: Record<string, string | string[]>) =>
  render(await SignIn({ searchParams: Promise.resolve(searchParams) }));

describe("login page", () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    ["no callbackUrl", {}, "/explore"],
    [
      "the login page itself",
      { callbackUrl: "/auth/login?callbackUrl=%2Fd%2Fx&error=OAuthCallback" },
      "/explore",
    ],
    ["another origin", { callbackUrl: "https://evil.com/x" }, "/explore"],
    ["a safe path", { callbackUrl: "/d/some-droplet" }, "/d/some-droplet"],
  ])("signs in with %s -> %s", async (_name, params, expected) => {
    await renderPage({ ...params, error: "OAuthCallback" });
    fireEvent.click(screen.getByRole("button"));
    expect(signIn).toHaveBeenCalledWith("azure-ad", { callbackUrl: expected });
  });

  it.each([
    ["OAuthCallback", "Sign-in didn't finish. Try again."],
    ["AccessDenied", "This account doesn't have access to Odyssey."],
  ])("shows a message for ?error=%s", async (error, message) => {
    await renderPage({ error });
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByText(error)).toBeNull();
  });

  it("shows no alert without an error", async () => {
    await renderPage({});
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import { getServerSession } from "next-auth";
import { getProviders, signIn, type ClientSafeProvider } from "next-auth/react";
import NotFoundRoute from "@/app/(general)/not-found";
import UnauthorizedRoute from "@/app/(general)/unauthorized/page";
import HomeRoute from "@/app/(general)/page";
import RequestAccessPage from "@/app/(general)/request-access/page";
import SignIn from "@/app/(general)/auth/login/page";
import { getCurrentUser } from "@/lib/auth/session";
import { getLoginProviders } from "@/lib/auth/login-providers";
import { getRandomFunFactDroplet } from "@/lib/requests/droplet";
import { getLandingShowcase } from "@/lib/landing-showcase";

jest.mock("@/lib/auth/session", () => ({
  getCurrentUser: jest.fn(),
}));

// Signed-in redirects moved to middleware.ts; these mocks only exist so the
// tests can assert the pages no longer read the session or fetch data.
jest.mock("next-auth", () => ({
  getServerSession: jest.fn(),
}));

jest.mock("next-auth/react", () => ({
  getProviders: jest.fn(),
  signIn: jest.fn(),
}));

jest.mock("@/lib/requests/droplet", () => ({
  getRandomFunFactDroplet: jest.fn(),
}));

jest.mock("@/lib/landing-showcase", () => ({
  getLandingShowcase: jest.fn(async () => ({
    droplets: [],
    playlist: null,
    emblemUrls: {},
    badge: null,
  })),
}));

jest.mock("@/lib/auth/login-providers", () => ({
  getLoginProviders: jest.fn(),
}));

jest.mock("@/components/requests/access-request-form", () => ({
  RequestAccessForm: () => <form aria-label="request access form" />,
}));

const loginProviders: Record<string, ClientSafeProvider> = {
  "azure-ad": {
    id: "azure-ad",
    name: "Azure Active Directory",
    type: "oauth",
    signinUrl: "http://localhost:3000/api/auth/signin/azure-ad",
    callbackUrl: "http://localhost:3000/api/auth/callback/azure-ad",
  },
  github: {
    id: "github",
    name: "GitHub",
    type: "oauth",
    signinUrl: "http://localhost:3000/api/auth/signin/github",
    callbackUrl: "http://localhost:3000/api/auth/callback/github",
  },
};

describe("General Pages", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("HomeRoute", () => {
    it("renders the anonymous calls to action", async () => {
      render(await HomeRoute());

      expect(
        screen.getByRole("heading", {
          level: 1,
          name: "Short lessons that teach back.",
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Start exploring" }),
      ).toHaveAttribute("href", "/explore");
      expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
        "href",
        "/auth/login",
      );
      expect(
        screen.getByRole("link", { name: "Request access to create droplets" }),
      ).toHaveAttribute("href", "/request-access");
      expect(screen.getByRole("search")).toHaveAttribute("action", "/explore");
      expect(
        screen.queryByRole("link", { name: /Create a Droplet/ }),
      ).not.toBeInTheDocument();
    });

    it("reads no session, only the public showcase", async () => {
      render(await HomeRoute());

      expect(getLandingShowcase).toHaveBeenCalledTimes(1);
      expect(getCurrentUser).not.toHaveBeenCalled();
      expect(getServerSession).not.toHaveBeenCalled();
      expect(getRandomFunFactDroplet).not.toHaveBeenCalled();
    });
  });

  describe("RequestAccessPage", () => {
    it("renders the form without reading the session", () => {
      render(<RequestAccessPage />);

      expect(
        screen.getByRole("heading", { name: "Request Access" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("form", { name: "request access form" }),
      ).toBeInTheDocument();
      expect(getServerSession).not.toHaveBeenCalled();
    });
  });

  describe("SignIn", () => {
    const originalUrl = process.env.NEXTAUTH_URL;

    beforeEach(() => {
      jest.mocked(getLoginProviders).mockReturnValue(loginProviders);
      process.env.NEXTAUTH_URL = "http://localhost:3000";
    });

    afterAll(() => {
      if (originalUrl === undefined) delete process.env.NEXTAUTH_URL;
      else process.env.NEXTAUTH_URL = originalUrl;
    });

    async function renderSignIn(
      callbackUrl?: string | string[],
      error?: string | string[],
    ) {
      render(
        await SignIn({
          searchParams: Promise.resolve({
            ...(callbackUrl === undefined ? {} : { callbackUrl }),
            ...(error === undefined ? {} : { error }),
          }),
        }),
      );
    }

    function clickMyNortheastern() {
      fireEvent.click(
        screen.getByRole("button", { name: "Log in with My Northeastern" }),
      );
    }

    it("renders a button per configured provider without self-fetching", async () => {
      await renderSignIn();

      expect(
        screen.getByRole("button", { name: "Log in with My Northeastern" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /Log in with\s+GitHub/ }),
      ).toBeInTheDocument();
      expect(getLoginProviders).toHaveBeenCalledTimes(1);
      expect(getProviders).not.toHaveBeenCalled();
    });

    it("signs in with the default landing page when there is no callbackUrl", async () => {
      await renderSignIn();
      clickMyNortheastern();

      expect(signIn).toHaveBeenCalledWith("azure-ad", {
        callbackUrl: "/explore",
      });
    });

    it.each([
      ["a relative path", "/d/some-droplet", "/d/some-droplet"],
      [
        "next-auth's absolute same-origin URL",
        "http://localhost:3000/d/some-droplet/lesson/2?tab=quiz",
        "/d/some-droplet/lesson/2?tab=quiz",
      ],
      ["a group link", "/g/fall-cs2500", "/g/fall-cs2500"],
    ])(
      "passes on a callbackUrl that is %s",
      async (_label, callbackUrl, expected) => {
        await renderSignIn(callbackUrl);
        fireEvent.click(
          screen.getByRole("button", { name: /Log in with\s+GitHub/ }),
        );

        expect(signIn).toHaveBeenCalledWith("github", {
          callbackUrl: expected,
        });
      },
    );

    it.each([
      "https://evil.com/d/x",
      "//evil.com/d/x",
      "/\\evil.com",
      "/.//evil.com",
      "javascript:alert(1)",
      "d/some-droplet",
      "/auth/login",
    ])(
      "drops the unsafe callbackUrl %s and uses the default",
      async (callbackUrl) => {
        await renderSignIn(callbackUrl);
        clickMyNortheastern();

        expect(signIn).toHaveBeenCalledWith("azure-ad", {
          callbackUrl: "/explore",
        });
      },
    );

    it.each([
      ["OAuthCallback", "Sign-in didn't finish. Try again."],
      ["AccessDenied", "This account doesn't have access to Odyssey."],
    ])(
      "shows a message for ?error=%s, not the code",
      async (error, message) => {
        await renderSignIn(undefined, error);

        expect(screen.getByRole("alert")).toHaveTextContent(message);
        expect(screen.queryByText(error)).not.toBeInTheDocument();
      },
    );

    it("shows no alert without an error, and never carries one into callbackUrl", async () => {
      await renderSignIn(
        "/auth/login?callbackUrl=%2Fd%2Fx&error=OAuthCallback",
      );
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      clickMyNortheastern();

      expect(signIn).toHaveBeenCalledWith("azure-ad", {
        callbackUrl: "/explore",
      });
    });

    it("ignores a repeated callbackUrl", async () => {
      await renderSignIn(["/d/a", "https://evil.com"]);
      clickMyNortheastern();

      expect(signIn).toHaveBeenCalledWith("azure-ad", {
        callbackUrl: "/explore",
      });
    });
  });

  describe("UnauthorizedRoute", () => {
    it("renders no access message", () => {
      render(<UnauthorizedRoute />);

      expect(
        screen.getByText(
          "You do not have permission to access this application.",
        ),
      ).toBeInTheDocument();
    });
  });

  describe("NotFoundRoute", () => {
    it("renders not found message", () => {
      render(<NotFoundRoute />);
      expect(
        screen.getByText(
          "The requested resource does not exist, or you do not have access to it.",
        ),
      ).toBeInTheDocument();
    });

    it("renders home page link", () => {
      render(<NotFoundRoute />);
      expect(screen.getByText("Return to Home Page")).toBeInTheDocument();
    });
  });
});

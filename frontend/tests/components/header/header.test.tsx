import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname, useRouter } from "next/navigation";
import { Header, isLessonPath } from "@/components/header/index";
import { AuthorizedUserRoleTitle as Role } from "@/lib/globals";
import { useLessonPanelStore } from "@/stores/lesson-panel-store";
import type { User } from "@/types";

jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
  useRouter: jest.fn(),
}));
jest.mock("next-auth/react", () => ({ signIn: jest.fn(), signOut: jest.fn() }));
jest.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: jest.fn() }),
}));
jest.mock("@/components/streaks/streak-pill", () => ({
  StreakPill: () => null,
}));

const signedIn = (...roles: Role[]) =>
  ({
    name: "Brady Cai",
    email: "b@northeastern.edu",
    roles,
  }) as unknown as User;

const renderHeader = (
  user: User | undefined,
  { pathname = "/home", reviewCount = null as number | null } = {},
) => {
  jest.mocked(usePathname).mockReturnValue(pathname);
  return render(
    <Header user={user} authorizedUser={null} reviewCount={reviewCount} />,
  );
};

const scrollTo = (y: number) =>
  act(() => {
    Object.defineProperty(window, "scrollY", { value: y, configurable: true });
    window.dispatchEvent(new Event("scroll"));
  });

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useRouter).mockReturnValue({ push: jest.fn() } as never);
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
});

describe("isLessonPath", () => {
  it.each([
    ["/d/intro-to-sql/joins", true],
    ["/d/intro-to-sql/recap", false],
    ["/d/intro-to-sql", false],
    ["/explore", false],
  ])("%s -> %s", (pathname, expected) => {
    expect(isLessonPath(pathname)).toBe(expected);
  });
});

describe("Header (ODY-1001)", () => {
  const bar = () => within(screen.getByRole("navigation", { name: "Main" }));
  // Each link's label, without its count
  const barLinks = () =>
    bar()
      .getAllByRole("link")
      .map((link) => link.firstChild?.textContent);

  it("never renders Ask Mentor: it lives in the lesson's button column", () => {
    act(() => useLessonPanelStore.getState().setMentorAvailable(true));
    renderHeader(signedIn(Role.User), { pathname: "/d/intro-to-sql/joins" });

    expect(document.getElementById("ask-mentor-button")).toBeNull();
    expect(screen.queryByRole("button", { name: /Ask Mentor/ })).toBeNull();
    act(() => useLessonPanelStore.getState().reset());
  });

  it("gives a student Home, Explore, Groups and Create (Figma Top bar)", () => {
    renderHeader(signedIn(Role.User));

    expect(barLinks()).toEqual(["Home", "Explore", "Groups", "Create"]);
    expect(bar().getByRole("link", { name: "Create" })).toHaveAttribute(
      "href",
      "/creation-request",
    );
  });

  it("adds Review, with the queue count, and Admin for an admin", () => {
    renderHeader(signedIn(Role.SysAdmin), { reviewCount: 4 });

    expect(barLinks()).toEqual([
      "Home",
      "Explore",
      "Groups",
      "Create",
      "Review",
      "Admin",
    ]);
    expect(
      bar().getByRole("link", { name: "Review 4 waiting" }),
    ).toHaveAttribute("href", "/review");
  });

  it("underlines the current section", () => {
    renderHeader(signedIn(Role.User), { pathname: "/g/cs3200" });

    const groups = bar().getByRole("link", { name: "Groups" });
    expect(groups).toHaveAttribute("aria-current", "page");
    expect(groups.closest("li")).toHaveClass("border-accent");
    expect(bar().getByRole("link", { name: "Home" }).closest("li")).toHaveClass(
      "border-transparent",
    );
  });

  it("opens a section's pages from its arrow", async () => {
    const user = userEvent.setup();
    renderHeader(signedIn(Role.User));

    await user.click(bar().getByRole("button", { name: "More in Home" }));

    expect(
      screen.getByRole("menuitem", { name: "My Droplets" }),
    ).toHaveAttribute("href", "/home/droplets");
  });

  it("puts Profile, Friends and Keyboard shortcuts in the phone menu", async () => {
    const user = userEvent.setup();
    renderHeader(signedIn(Role.User));

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const menu = screen.getByRole("dialog", { name: "Menu" });
    expect(within(menu).getByRole("link", { name: "Friends" })).toHaveAttribute(
      "href",
      "/settings/friends",
    );
    expect(within(menu).getByRole("link", { name: "Profile" })).toBeVisible();

    await user.click(
      within(menu).getByRole("button", { name: "Keyboard shortcuts" }),
    );

    expect(
      screen.getByRole("dialog", { name: "Keyboard shortcuts" }),
    ).toBeInTheDocument();
  });

  it("slides away while a lesson scrolls down, and comes back on the way up", () => {
    renderHeader(signedIn(Role.User), { pathname: "/d/intro-to-sql/joins" });
    const bar = screen.getByRole("banner");

    scrollTo(400);
    expect(bar).toHaveAttribute("data-hidden", "true");
    expect(bar).toHaveClass(
      "max-md:-translate-y-full",
      "motion-reduce:transition-none",
    );

    scrollTo(200);
    expect(bar).not.toHaveAttribute("data-hidden");
  });

  it("stays put on pages that aren't lessons", () => {
    renderHeader(signedIn(Role.User), { pathname: "/explore" });

    scrollTo(400);

    expect(screen.getByRole("banner")).not.toHaveAttribute("data-hidden");
  });
});

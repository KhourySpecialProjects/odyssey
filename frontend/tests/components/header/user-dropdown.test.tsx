import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UserDropdown } from "@/components/header/user-dropdown";
import { TimeZone } from "@/types";
import { AuthorizedUserRoleTitle } from "@/lib/globals";

jest.mock("next-auth/react", () => ({
  signOut: jest.fn(),
}));

jest.mock("next/link", () => {
  const { forwardRef } = jest.requireActual("react");
  // Passes Radix's asChild props (role="menuitem", handlers) through
  return forwardRef(
    (
      props: React.AnchorHTMLAttributes<HTMLAnchorElement>,
      ref: React.Ref<HTMLAnchorElement>,
    ) => <a ref={ref} {...props} />,
  );
});

describe("UserDropdown", () => {
  const mockUser = {
    name: "Test User",
    email: "test@northeastern.edu",
    roles: [AuthorizedUserRoleTitle.Faculty],
    isActive: true,
  };

  const mockAuthorizedUser = {
    id: 1,
    email: "user@northeastern.edu",
    firstName: "John",
    lastName: "Doe",
    bio: "Test bio",
    profilePhoto: "https://example.com/photo.jpg",
    isEnabled: true,
    isPublic: true,
    roles: [{ id: 1, title: AuthorizedUserRoleTitle.Faculty }],
    linkedin: "https://www.google.com/",
    github: "https://www.google.com/",
    firstTime: false,
    friendships: [],
    sent_requests: [],
    received_requests: [],
    blocked: [],
    was_blocked: [],
    timeZone: "America/New_York" as TimeZone,
    website: "",
    groups: [],
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Rendering", () => {
    it("shows a 32px initials avatar, without a greeting (Figma Top bar)", () => {
      render(
        <UserDropdown user={mockUser} authorizedUser={mockAuthorizedUser} />,
      );

      expect(screen.getByText("TU").parentElement).toHaveClass("h-8", "w-8");
      expect(screen.queryByText(/hi,/i)).not.toBeInTheDocument();
    });

    it("renders dropdown trigger", () => {
      const { container } = render(
        <UserDropdown user={mockUser} authorizedUser={mockAuthorizedUser} />,
      );

      const trigger = container.querySelector('[type="button"]');
      expect(trigger).toBeInTheDocument();
    });

    it("renders user avatar component", () => {
      const { container } = render(
        <UserDropdown user={mockUser} authorizedUser={mockAuthorizedUser} />,
      );

      // Check for avatar container instead of img
      const avatarContainer = container.querySelector(
        ".relative.flex.aspect-square",
      );
      expect(avatarContainer).toBeInTheDocument();
    });

    it("renders ChevronDown icon", () => {
      const { container } = render(
        <UserDropdown user={mockUser} authorizedUser={mockAuthorizedUser} />,
      );

      const chevron = container.querySelector(".trigger-icon");
      expect(chevron).toBeInTheDocument();
    });

    it("opens from the keyboard, because the trigger is a real button (ODY-1001)", async () => {
      const user = userEvent.setup();
      render(
        <UserDropdown user={mockUser} authorizedUser={mockAuthorizedUser} />,
      );

      screen.getByRole("button", { name: /account menu/i }).focus();
      await user.keyboard("{Enter}");

      expect(screen.getByRole("menu")).toBeInTheDocument();
    });
  });

  describe("Menu items (ODY-1001)", () => {
    const openMenu = async (props = {}) => {
      const user = userEvent.setup();
      render(
        <UserDropdown
          user={mockUser}
          authorizedUser={mockAuthorizedUser}
          {...props}
        />,
      );
      screen.getByRole("button", { name: /account menu/i }).focus();
      await user.keyboard("{Enter}");
      return user;
    };

    it("links Profile, Friends and Settings", async () => {
      await openMenu();

      expect(screen.getByRole("menuitem", { name: "Profile" })).toHaveAttribute(
        "href",
        "/prof/test",
      );
      expect(screen.getByRole("menuitem", { name: "Friends" })).toHaveAttribute(
        "href",
        "/settings/friends",
      );
      expect(
        screen.getByRole("menuitem", { name: "Settings" }),
      ).toHaveAttribute("href", "/settings");
    });

    it("opens the keyboard shortcuts", async () => {
      const onOpenShortcuts = jest.fn();
      const user = await openMenu({ onOpenShortcuts });

      await user.click(
        screen.getByRole("menuitem", { name: "Keyboard shortcuts" }),
      );

      expect(onOpenShortcuts).toHaveBeenCalledTimes(1);
    });
  });

  describe("User Display", () => {
    it.each([
      ["the name's initials", mockUser, "TU"],
      ["at most two", { ...mockUser, name: "Ada Byron King" }, "AB"],
    ])("shows %s", (_label, user, initials) => {
      render(<UserDropdown user={user} authorizedUser={null} />);

      expect(screen.getByText(initials)).toBeInTheDocument();
    });

    it("shows an icon when there's no name", () => {
      const { container } = render(
        <UserDropdown
          user={{ ...mockUser, name: undefined }}
          authorizedUser={null}
        />,
      );

      expect(
        container.querySelector("svg.lucide-user-round"),
      ).toBeInTheDocument();
    });

    it("names the user, with their NUID, inside the open menu", async () => {
      const user = userEvent.setup();
      render(
        <UserDropdown
          user={{ ...mockUser, nuid: "001234567" }}
          authorizedUser={mockAuthorizedUser}
        />,
      );
      await user.click(screen.getByRole("button", { name: /account menu/i }));

      expect(
        screen.getByText("Test User (001234567)", { exact: false }),
      ).toBeInTheDocument();
    });
  });

  describe("Trigger Styling", () => {
    it("applies hover styles to trigger", () => {
      const { container } = render(
        <UserDropdown user={mockUser} authorizedUser={mockAuthorizedUser} />,
      );

      const trigger = container.querySelector(".group");
      expect(trigger).toHaveClass("hover:bg-subtle");
    });

    it("applies transition classes", () => {
      const { container } = render(
        <UserDropdown user={mockUser} authorizedUser={mockAuthorizedUser} />,
      );

      const trigger = container.querySelector(".group");
      expect(trigger).toHaveClass("transition-colors");
    });

    it("has aria attributes for accessibility", () => {
      const { container } = render(
        <UserDropdown user={mockUser} authorizedUser={mockAuthorizedUser} />,
      );

      const trigger = container.querySelector('[type="button"]');
      expect(trigger).toHaveAttribute("aria-haspopup", "menu");
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });
  });
});

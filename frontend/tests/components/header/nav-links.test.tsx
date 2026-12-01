import { fireEvent, render, screen } from "@testing-library/react";
import { usePathname } from "next/navigation";
import { isNavItemActive, NavLinks } from "@/components/header/nav-links";

jest.mock("next/navigation", () => ({ usePathname: jest.fn() }));
jest.mock("next/link", () => {
  const Link = ({
    children,
    href,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );
  return Link;
});

const home = { href: "/activity", label: "Home" };
const groups = {
  href: "/g/dashboard?tab=member",
  label: "Groups",
  activePrefix: "/g/",
};
const review = { href: "/review", label: "Review" };
const items = [home, groups, review];

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(usePathname).mockReturnValue("/activity");
});

describe("isNavItemActive", () => {
  it.each([
    ["/activity", home, true],
    ["/activity/droplets", home, true],
    ["/activityx", home, false],
    ["/g/dashboard", groups, true],
    ["/g/intro-to-sql", groups, true],
    ["/explore", groups, false],
  ])("%s with %o -> %s", (pathname, item, expected) => {
    expect(isNavItemActive(item, pathname)).toBe(expected);
  });
});

describe("NavLinks (ODY-1001)", () => {
  it("links each item and marks only the current page with aria-current", () => {
    render(<NavLinks items={items} />);

    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const groupsLink = screen.getByRole("link", { name: "Groups" });
    expect(groupsLink).toHaveAttribute("href", "/g/dashboard?tab=member");
    expect(groupsLink).not.toHaveAttribute("aria-current");
  });

  it.each([
    [4, "Review 4 waiting"],
    [0, "Review"],
    [null, "Review"],
  ])("a Review count of %p reads %j", (count, name) => {
    render(<NavLinks items={items} counts={{ "/review": count }} />);

    expect(screen.getByRole("link", { name })).toHaveAttribute(
      "href",
      "/review",
    );
  });

  it("calls onLinkClick when a menu link is followed", () => {
    const onLinkClick = jest.fn();
    render(<NavLinks items={items} variant="menu" onLinkClick={onLinkClick} />);

    fireEvent.click(screen.getByRole("link", { name: "Groups" }));

    expect(onLinkClick).toHaveBeenCalledTimes(1);
  });
});

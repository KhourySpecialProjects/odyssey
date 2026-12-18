import { render, screen } from "@testing-library/react";
import { usePathname } from "next/navigation";
import { DocsMobileNav, DocsNav } from "@/components/docs/docs-nav";

jest.mock("next/navigation", () => ({ usePathname: jest.fn() }));

const at = (pathname: string) =>
  (usePathname as jest.Mock).mockReturnValue(pathname);

describe("DocsNav", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("marks only the link for the page at the current URL", () => {
    at("/docs/lessons");
    render(<DocsNav />);
    expect(
      screen.getByRole("link", { name: "Build your lessons" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("link", { name: "Fill in the Overview" }),
    ).not.toHaveAttribute("aria-current");
  });

  it("closes the mobile menu once a link in it is followed", () => {
    at("/docs/create/overview");
    const { container, rerender } = render(<DocsMobileNav />);
    const menu = () => container.querySelector("details") as HTMLDetailsElement;
    menu().open = true;
    rerender(<DocsMobileNav />);
    expect(menu().open).toBe(true);

    at("/docs/lessons");
    rerender(<DocsMobileNav />);
    expect(menu().open).toBe(false);
  });
});

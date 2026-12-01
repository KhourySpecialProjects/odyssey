import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname, useRouter } from "next/navigation";
import { HeaderSearch } from "@/components/header/header-search";

jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
  useRouter: jest.fn(),
}));

const push = jest.fn();
const links = [
  { href: "/activity", label: "Home" },
  { href: "/review", label: "Review" },
];

const renderSearch = (pathname = "/activity") => {
  jest.mocked(usePathname).mockReturnValue(pathname);
  return render(
    <>
      <HeaderSearch links={links} />
      <main>
        <input type="search" aria-label="Search Explore" />
        <input aria-label="Note" />
      </main>
    </>,
  );
};

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useRouter).mockReturnValue({ push } as never);
});

describe("HeaderSearch (ODY-1001)", () => {
  it.each([
    ["⌘K", { key: "k", metaKey: true }],
    ["Ctrl+K", { key: "k", ctrlKey: true }],
    ["/", { key: "/" }],
  ])("%s opens search from anywhere", (_name, keys) => {
    renderSearch();

    fireEvent.keyDown(document.body, keys);

    expect(screen.getByRole("dialog", { name: "Search" })).toBeInTheDocument();
  });

  it("lets / type normally inside a field", () => {
    renderSearch();

    fireEvent.keyDown(screen.getByRole("textbox", { name: "Note" }), {
      key: "/",
    });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("searches Explore for what was typed", async () => {
    const user = userEvent.setup();
    renderSearch();
    await user.click(screen.getByRole("button", { name: /search/i }));

    await user.type(screen.getByRole("combobox"), "sql joins{Enter}");

    expect(push).toHaveBeenCalledWith("/explore?q=sql%20joins");
  });

  it("jumps to one of the bar's pages", async () => {
    const user = userEvent.setup();
    renderSearch();
    await user.click(screen.getByRole("button", { name: /search/i }));

    await user.click(screen.getByRole("option", { name: "Review" }));

    expect(push).toHaveBeenCalledWith("/review");
  });

  it("on Explore, hides the button and focuses Explore's own search box", () => {
    renderSearch("/explore");

    expect(
      screen.queryByRole("button", { name: /search/i }),
    ).not.toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: "k", metaKey: true });

    expect(
      screen.getByRole("searchbox", { name: "Search Explore" }),
    ).toHaveFocus();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

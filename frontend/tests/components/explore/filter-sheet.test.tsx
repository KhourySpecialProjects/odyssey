import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ExploreToolbar } from "@/components/explore/explore-toolbar";
import {
  countActiveFilters,
  showLabel,
} from "@/components/explore/filter-sheet";
import { SearchProvider } from "@/contexts/SearchContext";
import { sorting } from "@/lib/globals";
import type { Facet } from "@/lib/explore-filters";

let mockSearchParams = new URLSearchParams();
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/explore",
  useSearchParams: () => mockSearchParams,
}));

const facet = (overrides: Partial<Facet> = {}): Facet => ({
  name: "focusArea",
  label: "Focus Area",
  options: [
    { label: "Technical", value: "technical", count: 3 },
    { label: "Personal", value: "personal", count: 0 },
  ],
  ...overrides,
});
const manyTags = facet({
  name: "tags",
  label: "Tags",
  options: Array.from({ length: 9 }, (_, i) => ({
    label: i === 0 ? "Python" : `Tag ${i}`,
    value: `t${i}`,
    count: 1,
  })),
});

const renderBar = (
  query = "",
  facets: Facet[] = [facet()],
  resultCount: number | undefined = 7,
) => {
  mockSearchParams = new URLSearchParams(query);
  render(
    <SearchProvider>
      <ExploreToolbar
        facets={facets}
        sortOptions={sorting}
        resultCount={resultCount}
      />
    </SearchProvider>,
  );
};
const openSheet = async (name: RegExp | string = /^Filters/) => {
  await userEvent.click(screen.getByRole("button", { name }));
  return screen.getByRole("dialog", { name: "Filters" });
};

describe("Filters sheet on phones", () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    ["", "Filters"],
    ["focusArea=technical", "Filters (1)"],
    ["focusArea=technical,personal&tags=t1&q=py", "Filters (3)"],
  ])("labels the button for ?%s as %s", (query, label) => {
    renderBar(query, [facet(), manyTags]);
    expect(screen.getByRole("button", { name: label })).toBeVisible();
  });

  it("shows the button only below sm and the desktop facets only from sm", () => {
    renderBar();
    expect(screen.getByRole("button", { name: "Filters" })).toHaveClass(
      "sm:hidden",
    );
    const desktop = screen.getByRole("button", { name: /Focus Area/ });
    expect(desktop.parentElement).toHaveClass("hidden", "sm:contents");
  });

  it("has no Filters button when the tab has no facets", () => {
    renderBar("", []);
    expect(screen.queryByRole("button", { name: /^Filters/ })).toBeNull();
  });

  it("opens a sheet with the facet options, counts and 44px rows", async () => {
    renderBar();
    const sheet = await openSheet();
    const technical = within(sheet).getByRole("checkbox", {
      name: /Technical/,
    });
    expect(technical).toHaveTextContent("3");
    expect(technical).toHaveClass("min-h-11");
    expect(
      within(sheet).getByRole("checkbox", { name: /Personal/ }),
    ).toHaveAttribute("aria-disabled", "true");
  });

  it("puts a chosen option in the URL like the desktop bar", async () => {
    renderBar("q=py&page=3&sort=name:desc");
    const sheet = await openSheet();
    await userEvent.click(
      within(sheet).getByRole("checkbox", { name: /Technical/ }),
    );
    expect(mockPush).toHaveBeenCalledWith(
      "/explore?q=py&sort=name%3Adesc&focusArea=technical",
    );
  });

  it("ignores a disabled option but lets a chosen empty one be unchosen", async () => {
    renderBar("focusArea=personal");
    const sheet = await openSheet();
    await userEvent.click(
      within(sheet).getByRole("checkbox", { name: /Personal/ }),
    );
    expect(mockPush).toHaveBeenCalledWith("/explore");
  });

  it.each([
    [1, "Show 1 droplet"],
    [7, "Show 7 droplets"],
    [0, "Show 0 droplets"],
    [undefined, "Show droplets"],
  ])("labels the apply button for %s results as %s", (count, label) => {
    expect(showLabel(count)).toBe(label);
  });

  it("closes from the Show N droplets button without changing the URL", async () => {
    renderBar();
    const sheet = await openSheet();
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Show 7 droplets" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Filters" })).toHaveFocus();
  });

  it("has Clear all in the sheet only when something is chosen, and it clears like the bar", async () => {
    renderBar("focusArea=technical&page=2&sort=name:desc");
    const sheet = await openSheet(/^Filters \(1\)/);
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Clear all" }),
    );
    expect(mockPush).toHaveBeenCalledWith("/explore?sort=name%3Adesc");
  });

  it("omits Clear all when nothing is chosen", async () => {
    renderBar();
    const sheet = await openSheet();
    expect(
      within(sheet).queryByRole("button", { name: "Clear all" }),
    ).toBeNull();
  });

  it("searches a long facet in the sheet", async () => {
    renderBar("", [manyTags]);
    const sheet = await openSheet();
    await userEvent.type(
      within(sheet).getByRole("searchbox", { name: "Search Tags" }),
      "pyth",
    );
    expect(within(sheet).getAllByRole("checkbox")).toHaveLength(1);
    expect(
      within(sheet).getByRole("checkbox", { name: /Python/ }),
    ).toBeVisible();
  });

  it("counts chosen values across facets", () => {
    expect(countActiveFilters({ a: ["x", "y"], b: [], c: ["z"] })).toBe(3);
  });
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ExploreToolbar } from "@/components/explore/explore-toolbar";
import { NoResults } from "@/components/explore/no-results";
import { SearchProvider } from "@/contexts/SearchContext";
import { playlistSorting, sorting } from "@/lib/globals";
import type { Facet } from "@/lib/explore-filters";

let mockSearchParams = new URLSearchParams();
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/explore",
  useSearchParams: () => mockSearchParams,
}));

const facets: Facet[] = [
  {
    name: "focusArea",
    label: "Focus Area",
    options: [
      { label: "Technical", value: "technical", count: 3 },
      { label: "Personal", value: "personal", count: 0 },
    ],
  },
  {
    name: "tags",
    label: "Tags",
    options: [{ label: "Python", value: "python", count: 2 }],
  },
];

const renderToolbar = (
  query = "",
  props: { facets?: Facet[]; initialQuery?: string } = {},
) => {
  mockSearchParams = new URLSearchParams(query);
  render(
    <SearchProvider initialQuery={props.initialQuery}>
      <ExploreToolbar facets={props.facets ?? facets} sortOptions={sorting} />
    </SearchProvider>,
  );
};

describe("ExploreToolbar", () => {
  beforeEach(() => jest.clearAllMocks());

  it("renders the same bar on every tab: search, sort, and whatever facets the tab has", () => {
    renderToolbar("", { facets: [] });
    expect(screen.getByPlaceholderText("Search droplets")).toBeVisible();
    expect(screen.getByRole("button", { name: "Sort: A–Z" })).toBeVisible();
    expect(screen.queryByRole("button", { name: /Focus Area/ })).toBeNull();
  });

  it("puts Sort after the facets", () => {
    renderToolbar();
    const sort = screen.getByRole("button", { name: "Sort: A–Z" });
    const facet = screen.getByRole("button", { name: /Focus Area/ });
    expect(
      facet.compareDocumentPosition(sort) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("reads the chosen filters from the URL as chips", () => {
    renderToolbar("focusArea=technical&tags=python,gone");
    const chips = screen.getByRole("list", { name: "Active filters" });
    expect(chips).toHaveTextContent("Technical");
    expect(chips).toHaveTextContent("Python");
    expect(chips).toHaveTextContent("gone");
  });

  it("puts a chosen option in the URL, back on page 1", async () => {
    renderToolbar("q=py&page=3&sort=name:desc");
    await userEvent.click(screen.getByRole("button", { name: /Focus Area/ }));
    await userEvent.click(screen.getByRole("option", { name: /Technical/ }));
    expect(mockPush).toHaveBeenCalledWith(
      "/explore?q=py&sort=name%3Adesc&focusArea=technical",
    );
  });

  it("removes one value from its chip and keeps the rest", async () => {
    renderToolbar("focusArea=technical&tags=python");
    await userEvent.click(
      screen.getByRole("button", { name: "Remove filter Technical" }),
    );
    expect(mockPush).toHaveBeenCalledWith("/explore?tags=python");
  });

  it("Clear all drops every facet and the search but keeps sort and tab", async () => {
    renderToolbar(
      "contentType=droplets&focusArea=technical&tags=python&q=py&page=2&sort=name:desc",
    );
    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(mockPush).toHaveBeenCalledWith(
      "/explore?contentType=droplets&sort=name%3Adesc",
    );
  });

  it("shows the search as a chip, and removing it empties the search", async () => {
    renderToolbar("", { initialQuery: "recursion" });
    await userEvent.click(
      screen.getByRole("button", { name: "Remove filter Search: recursion" }),
    );
    expect(screen.getByPlaceholderText("Search droplets")).toHaveValue("");
  });

  it("shows no chips or Clear all when nothing is chosen", () => {
    renderToolbar();
    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
  });

  it("uses the sort options it is given", () => {
    mockSearchParams = new URLSearchParams();
    render(
      <SearchProvider>
        <ExploreToolbar facets={[]} sortOptions={playlistSorting} />
      </SearchProvider>,
    );
    expect(screen.getByRole("button", { name: "Sort: A–Z" })).toBeVisible();
  });
});

describe("NoResults", () => {
  beforeEach(() => jest.clearAllMocks());

  const renderEmpty = (query: string) => {
    mockSearchParams = new URLSearchParams(query);
    render(
      <SearchProvider>
        <NoResults
          icon={null}
          title="No droplets found"
          message="Nothing yet."
        />
      </SearchProvider>,
    );
  };

  it("offers Clear filters when a filter is active", async () => {
    renderEmpty("focusArea=technical&sort=name:desc");
    expect(screen.getByText("No droplets found")).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: "Clear filters" }),
    );
    expect(mockPush).toHaveBeenCalledWith("/explore?sort=name%3Adesc");
  });

  it("offers nothing on an empty catalog", () => {
    renderEmpty("sort=name:desc");
    expect(screen.getByText("Nothing yet.")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

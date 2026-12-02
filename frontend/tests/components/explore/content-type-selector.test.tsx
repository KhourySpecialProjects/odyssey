import { render, screen } from "@testing-library/react";
import { ContentTypeSelector } from "@/components/explore/content-type-selector";

let mockSearchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  usePathname: () => "/explore",
  useSearchParams: () => mockSearchParams,
}));

const renderTabs = (query = "") => {
  mockSearchParams = new URLSearchParams(query);
  render(<ContentTypeSelector droplets={1} playlists={2} voyages={3} />);
};

describe("ContentTypeSelector", () => {
  it("lists the three tabs with their counts", () => {
    renderTabs();
    expect(screen.getByRole("link", { name: "Droplets 1" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Playlists 2" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Voyages 3" })).toBeVisible();
  });

  it.each([
    [
      "page 1 and keeps the search",
      "q=py&page=3",
      "/explore?q=py&contentType=playlists",
    ],
    [
      "the facets and sort, which the other tab doesn't have",
      "focusArea=technical&tags=a&sort=rating:desc",
      "/explore?contentType=playlists",
    ],
  ])("starts the other tab with %s", (_label, query, href) => {
    renderTabs(query);
    expect(screen.getByRole("link", { name: "Playlists 2" })).toHaveAttribute(
      "href",
      href,
    );
  });

  it.each([
    ["playlists", "Playlists 2"],
    ["bogus", "Droplets 1"],
    [null, "Droplets 1"],
  ])("marks the tab for contentType=%s as current", (value, name) => {
    renderTabs(value ? `contentType=${value}` : "");
    expect(screen.getByRole("link", { name })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});

import { render, screen } from "@testing-library/react";
import { VoyagesGrid } from "@/components/explore/voyages-grid";
import { SearchProvider } from "@/contexts/SearchContext";
import type { Voyage } from "@/types";

let mockSearchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => "/explore",
  useSearchParams: () => mockSearchParams,
}));
jest.mock("@/components/explore/voyage-content-card", () => ({
  VoyageContentCard: ({ voyage }: { voyage: Voyage }) => (
    <li role="article">{voyage.name}</li>
  ),
}));

const voyages = ["Beta", "Alpha", "Gamma"].map(
  (name, id) => ({ id, name }) as Voyage,
);
const renderGrid = (query = "", search = "") => {
  mockSearchParams = new URLSearchParams(query);
  render(
    <SearchProvider initialQuery={search}>
      <VoyagesGrid voyages={voyages} />
    </SearchProvider>,
  );
};
const shown = () => screen.queryAllByRole("article").map((a) => a.textContent);

const countText = () => document.querySelector("p[aria-live]")?.textContent;

describe("VoyagesGrid", () => {
  it.each([
    ["A–Z by default", "", ["Alpha", "Beta", "Gamma"]],
    ["Z–A from the URL", "sort=name:desc", ["Gamma", "Beta", "Alpha"]],
  ])("sorts %s", (_label, query, expected) => {
    renderGrid(query);
    expect(shown()).toEqual(expected);
  });

  it("filters by the search", () => {
    renderGrid("", "ga");
    expect(shown()).toEqual(["Gamma"]);
  });

  it("offers Clear filters when the search finds nothing", () => {
    renderGrid("", "zzz");
    expect(shown()).toEqual([]);
    expect(screen.getByRole("button", { name: "Clear filters" })).toBeVisible();
  });

  it.each([
    ["", "3 voyages"],
    ["ga", "1 voyage"],
    ["zzz", "0 voyages"],
  ])("counts the shown voyages for search %p", (search, expected) => {
    renderGrid("", search);
    expect(countText()).toBe(expected);
  });
});

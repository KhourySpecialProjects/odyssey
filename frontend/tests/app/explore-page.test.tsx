import { render, screen } from "@testing-library/react";
import ExplorePage from "@/app/(general)/explore/page";
import { getDroplets } from "@/lib/requests/droplet";
import { getPlaylists } from "@/lib/requests/playlist-reads";
import { getVoyages } from "@/lib/requests/voyage";

jest.mock("@/lib/requests/droplet", () => ({ getDroplets: jest.fn() }));
jest.mock("@/lib/requests/playlist-reads", () => ({ getPlaylists: jest.fn() }));
jest.mock("@/lib/requests/voyage", () => ({ getVoyages: jest.fn() }));
jest.mock("@/lib/badges/explore-emblems", () => ({
  getEmblemUrls: jest.fn().mockResolvedValue({}),
}));

jest.mock("@/components/explore/droplets-grid", () => ({
  DropletsGrid: ({ droplets }: { droplets: unknown[] }) => (
    <div data-testid="droplets-grid">{droplets.length} droplets</div>
  ),
}));
jest.mock("@/components/explore/playlists-grid", () => ({
  PlaylistsGrid: () => <div data-testid="playlists-grid" />,
}));
jest.mock("@/components/explore/voyages-grid", () => ({
  VoyagesGrid: () => <div data-testid="voyages-grid" />,
}));
jest.mock("@/components/explore/content-type-selector", () => ({
  ContentTypeSelector: () => null,
}));
jest.mock("@/components/explore/explore-toolbar", () => ({
  ExploreToolbar: ({
    facets,
  }: {
    facets: { name: string; options: { value: string; count: number }[] }[];
  }) => <div data-testid="toolbar">{JSON.stringify(facets)}</div>,
}));
jest.mock("@/components/explore/tag-filter", () => ({
  getTagFacet: jest.fn().mockResolvedValue({
    name: "tags",
    label: "Tags",
    options: [{ label: "Python", value: "python" }],
  }),
}));
jest.mock("@/components/explore/explore-search-provider", () => ({
  ExploreSearchProvider: ({ children }: { children: React.ReactNode }) =>
    children,
}));

const renderPage = async (params: Record<string, string>) =>
  render(await ExplorePage({ searchParams: Promise.resolve(params) }));

describe("Explore page content type", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getDroplets as jest.Mock).mockResolvedValue([{ id: 1 }, { id: 2 }]);
    (getPlaylists as jest.Mock).mockResolvedValue([{ id: 7 }]);
    (getVoyages as jest.Mock).mockResolvedValue([]);
  });

  it("shows the plain header and subtitle", async () => {
    await renderPage({});
    expect(screen.getByRole("heading", { name: "Explore" })).toBeVisible();
    expect(
      screen.getByText(
        "Discover droplets, playlists and voyages from across Khoury College.",
      ),
    ).toBeVisible();
  });

  it("falls back to droplets for an unknown contentType", async () => {
    await renderPage({ contentType: "bogus" });

    expect(screen.getByTestId("droplets-grid")).toHaveTextContent("2 droplets");
    expect(screen.queryByTestId("playlists-grid")).not.toBeInTheDocument();
    // Full tile data for droplets; playlists only fetched for the count
    expect(getDroplets).toHaveBeenCalledWith(
      expect.objectContaining({
        fields: expect.arrayContaining(["name", "slug"]),
      }),
    );
    expect(getPlaylists).toHaveBeenCalledWith(
      expect.objectContaining({ fields: ["id"] }),
    );
  });

  it("shows playlists with full data when requested", async () => {
    await renderPage({ contentType: "playlists" });

    expect(screen.getByTestId("playlists-grid")).toBeInTheDocument();
    expect(getPlaylists).toHaveBeenCalledWith(
      expect.not.objectContaining({ fields: ["id"] }),
    );
  });
});

describe("Explore page filters (ODY-256)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getDroplets as jest.Mock).mockResolvedValue([
      {
        id: 1,
        focusArea: "technical",
        type: "skill",
        tags: [{ slug: "python" }],
      },
      { id: 2, focusArea: "personal", type: "skill", tags: [] },
    ]);
    (getPlaylists as jest.Mock).mockResolvedValue([]);
    (getVoyages as jest.Mock).mockResolvedValue([]);
  });

  it("filters droplets by every facet in the URL, difficulty included", async () => {
    await renderPage({
      difficulty: "beginner,advanced",
      focusArea: "technical",
    });

    const filters = (getDroplets as jest.Mock).mock.calls[0][0].filters.$and;
    expect(filters).toContainEqual({
      $or: [
        { difficulty: { $eq: "beginner" } },
        { difficulty: { $eq: "advanced" } },
      ],
    });
    expect(filters).toContainEqual({
      $or: [{ focusArea: { $eq: "technical" } }],
    });
  });

  it("gives each option the count of published droplets it would show", async () => {
    await renderPage({ focusArea: "technical" });

    const facets = JSON.parse(screen.getByTestId("toolbar").textContent ?? "");
    const counts = (name: string) =>
      Object.fromEntries(
        facets
          .find((f: { name: string }) => f.name === name)
          .options.map((o: { value: string; count: number }) => [
            o.value,
            o.count,
          ]),
      );
    // focusArea ignores its own choice; the other facets respect it
    expect(counts("focusArea")).toMatchObject({ technical: 1, personal: 1 });
    expect(counts("tags")).toEqual({ python: 1 });
    expect(counts("difficulty")).toMatchObject({ beginner: 0 });
  });

  it("shows no facets on the playlists tab", async () => {
    await renderPage({ contentType: "playlists" });

    expect(screen.getByTestId("toolbar")).toHaveTextContent("[]");
  });
});
